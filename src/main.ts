import * as THREE from 'three';
import { LEVELS } from './levels';
import { Replayer } from './play/replayer';
import { createSound } from './play/sound';
import { PyClient } from './python/client';
import { createAvatarControls } from './render/avatar';
import { createScene } from './render/scene';
import { Block, blockByName } from './shared/blocks';
import { applyVariant, buildWorld, countLines, isGoalMet, starsFor } from './shared/rules';
import type { BotState, Facing, Goal, Level, RunEvent, RunResult } from './shared/types';
import type { World } from './shared/world';
import { createEditor } from './ui/editor';
import { createHud } from './ui/hud';
import { isUnlocked, loadProgress, saveStars } from './ui/progress';
import { lang, pickLang, S, setLang, type Lang } from './ui/strings';

const canvas = document.getElementById('world') as HTMLCanvasElement;
const bubble = document.getElementById('bubble')!;
const saved = (() => { try { return localStorage.getItem('pyblock.lang'); } catch { return null; } })();
setLang(pickLang(location.search, saved, navigator.languages));
document.documentElement.lang = lang;
const hud = createHud();
hud.relabel(lang);
const client = new PyClient();
const editor = createEditor(document.getElementById('editor')!, '');
const view = (() => {
  try {
    return createScene(canvas);
  } catch (e) {
    // No WebGL (blocked GPU, old device): say so instead of leaving a dead page.
    const note = document.createElement('p');
    note.id = 'no-webgl';
    note.textContent = S.ui.noWebgl;
    canvas.replaceWith(note);
    throw e;
  }
})();
let progress = loadProgress();
// ?level=N opens that level, or the highest open one before it; otherwise the level the kid was on, if still open.
const asked = new URLSearchParams(location.search).get('level');
const savedLevel = (() => { try { return localStorage.getItem('pyblock.level'); } catch { return null; } })();
let index = Math.max(0, LEVELS.findIndex((l) => l.id === Number(asked ?? savedLevel)));
if (asked === null && !isUnlocked(progress, index)) index = 0;
while (!isUnlocked(progress, index)) index--;
const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const speedSaved = (() => { try { return localStorage.getItem('pyblock.speed'); } catch { return null; } })();
let fast = speedSaved === '2';
const sound = createSound();
sound.muted = (() => { try { return localStorage.getItem('pyblock.sound') === 'off'; } catch { return false; } })();
let soundEv: RunEvent | null = null; // the event whose sound already played
let inv: Record<string, number> = {}; // what the robot carries at this point of the replay
let level: Level, runLevel: Level, world: World, shown: BotState;
let runId = 0; // bumped whenever a run is superseded (new run, stop, level change)
let bubbleUntil = 0;
let lastResult: RunResult | null = null;
let hintStep = 0; // 0 = the NPC line, 1-3 = that hint
let cheer: 'npcSuccess' | 'npcAllDone' | null = null; // the NPC's success line, shown until a hint or another level
let ghost = false; // a demo is playing: the robot is see-through
const demoSeen = new Set<number>(); // levels whose demo played on entry this page session

// Phones and tablets have no keyboard to walk with: hide the avatar and keep the camera on the robot.
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
view.avatar.visible = !touch;
const controls = createAvatarControls({ avatar: view.avatar, orbit: view.orbit, canvas, getWorld: () => world, getSpawn: () => level.player });
const yawOf = (f: Facing) => (-f * Math.PI) / 2;
const startDist = view.orbit.dist;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const { head: robotHead, body, arms } = view.robot.userData as { head: THREE.Object3D; body: THREE.Object3D; arms: THREE.Object3D[] };

/** Puts the animated bits back to rest (also when a replay was cut short). */
function resetFx() {
  view.dropBox.visible = false;
  robotHead.rotation.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  for (const a of arms) a.rotation.set(0, 0, 0);
}

function placeRobot(b: BotState) {
  resetFx();
  shown = { pos: { ...b.pos }, facing: b.facing };
  view.robot.position.set(b.pos.x + 0.5, b.pos.y, b.pos.z + 0.5);
  view.robot.rotation.set(0, yawOf(b.facing), 0);
}

function setGhost(on: boolean) {
  if (ghost === on) return;
  ghost = on;
  view.robot.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.material.transparent = on;
    o.material.opacity = on ? 0.45 : 1;
    o.material.needsUpdate = true; // three.js compiles opaque materials without alpha
  });
}

/** Builds the world, goal and robot of one concrete level from scratch; the robot is solid again (ends any demo). */
function setStage(l: Level) {
  runLevel = l;
  world = buildWorld(l);
  view.setWorld(world);
  view.setGoal(l.goal);
  placeRobot(l.bot);
  setGhost(false);
  inv = { ...l.inventory };
  showInv();
}

function showInv() {
  const e = Object.entries(inv);
  hud.setInv(runLevel.inventory ? `🎒 ${e.map(([k, n]) => `${k} ${n === Infinity ? '∞' : n}`).join(' · ')}` : null);
}

function refreshLevels() {
  const items = LEVELS.flatMap((l, i) => (isUnlocked(progress, i) ? [{ id: l.id, label: progress.stars[l.id] ? `${l.id} ${starText(progress.stars[l.id])}` : String(l.id) }] : []));
  hud.setLevels(items, level.id);
}

function say(text: string, ms = 2500) {
  bubble.textContent = text.length > 120 ? `${text.slice(0, 119)}…` : text; // the console keeps the whole text
  bubble.hidden = false;
  bubbleUntil = performance.now() + ms;
}

/** "Bonk": a small hop and a wobble in place. */
function bonk(at: { x: number; y: number; z: number }, t: number) {
  const r = view.robot;
  r.position.set(at.x + 0.5, at.y + Math.sin(Math.PI * t) * 0.15, at.z + 0.5);
  r.rotation.z = Math.sin(t * Math.PI * 4) * 0.2 * (1 - t);
  if (t === 1) r.rotation.z = 0;
}

/** Draws one recorded event at progress t (0→1); t === 1 commits it to `shown`. */
function apply(ev: RunEvent, t: number) {
  const r = view.robot;
  if (ev !== soundEv && (ev.kind === 'move' || ev.kind === 'place' || ev.kind === 'dig')) {
    soundEv = ev;
    if (!ghost) sound.play(ev.ok ? ev.kind : 'fail'); // the demo stays quiet
  }
  if (ev.kind === 'move') {
    const { from, to } = ev;
    if (ev.ok) {
      const hop = Math.sin(Math.PI * t) * (to.y !== from.y ? 0.5 : 0.08);
      r.position.set(lerp(from.x, to.x, t) + 0.5, lerp(from.y, to.y, t) + hop, lerp(from.z, to.z, t) + 0.5);
    } else bonk(from, t);
    if (t === 1) {
      shown.pos = { ...to };
      r.rotation.z = 0;
    }
  } else if (ev.kind === 'turn') {
    const a = yawOf(shown.facing), d = yawOf(ev.facing) - a;
    r.rotation.y = a + Math.atan2(Math.sin(d), Math.cos(d)) * t;
    if (t === 1) shown.facing = ev.facing;
  } else if (ev.kind === 'place' || ev.kind === 'dig') {
    const { at } = ev, p = shown.pos;
    if (!ev.ok) return bonk(p, t);
    if (ev.kind === 'place') {
      // The block drops from in front of the robot's head into its cell.
      const box = view.dropBox;
      view.setDropBlock(blockByName(ev.block) ?? Block.Stone);
      box.visible = t < 1;
      box.position.set(lerp(p.x + 0.5 + (at.x - p.x) * 0.5, at.x + 0.5, t), lerp(p.y + 1.4, at.y + 0.25, t * t), lerp(p.z + 0.5 + (at.z - p.z) * 0.5, at.z + 0.5, t));
    } else {
      for (const a of arms) a.rotation.x = Math.sin(t * Math.PI * 6) * 0.9;
      body.rotation.z = Math.sin(t * Math.PI * 8) * 0.06;
    }
    if (t === 1) {
      resetFx();
      if (ev.kind === 'place') inv[ev.block]--; // Infinity stays Infinity
      else inv[ev.block] = (inv[ev.block] ?? 0) + 1;
      showInv();
      world.set(at.x, at.y, at.z, ev.kind === 'place' ? blockByName(ev.block)! : Block.Air);
      view.setWorld(world);
    }
  } else if (ev.kind === 'look') {
    // Head tilts toward the cell: up, down, or a small side nod for straight ahead.
    const k = Math.sin(Math.PI * t), dy = ev.at.y - shown.pos.y;
    robotHead.rotation.x = dy * 0.5 * k;
    robotHead.rotation.z = dy === 0 ? 0.25 * k : 0;
    if (t === 1) resetFx();
  }
}

const replayer = new Replayer({
  apply,
  onLine: (n) => editor.highlightLine(n),
  // A demo is not the kid's run: its output stays out of their console.
  onSay: (t) => (say(t), ghost || hud.log(`🤖 ${t}`)),
  onPrint: (t: string) => ghost || hud.log(t),
  stepMs: fast ? 150 : 300,
});

function load(i: number) {
  runId++;
  replayer.cancel();
  client.stop();
  index = i;
  level = LEVELS[i];
  try { localStorage.setItem('pyblock.level', String(level.id)); } catch {}
  setStage(applyVariant(level, 0)); // variant 0 until a run picks one
  controls.place(level.player);
  view.orbit.yaw = yawOf(level.bot.facing) + (level.cameraYaw ?? 0.35); // start behind the robot so "forward" points into the screen
  view.orbit.dist = level.cameraDist ?? startDist;
  view.follow(touch ? view.robot : view.avatar);
  view.snap();
  bubble.hidden = true;
  hintStep = 0;
  cheer = null;
  showLevelText();
  refreshLevels();
  hud.hideResult();
  hud.clearLog();
  hud.setRunning(false);
  editor.setCode(level.startCode);
  if (level.demo && !demoSeen.has(level.id)) {
    demoSeen.add(level.id);
    playDemo();
  }
}

function showLevelText() {
  const t = S.levels[level.id];
  hud.setTitle(S.ui.level(level.id, t.title));
  hud.setSpeed(fast ? '×2' : '×1');
  hud.setNpc(cheer ? S.ui[cheer] : hintStep ? `💡 ${hintStep}/3 ${t.hints[hintStep - 1]}` : t.npc);
}

/** Plays the start code once on variant 0 with a see-through robot, then puts the level back (spec §6.2). Not a run: no result or message. */
async function playDemo() {
  const id = ++runId;
  replayer.cancel();
  hud.setRunning(false);
  hud.hideResult();
  setStage(applyVariant(level, 0));
  setGhost(true);
  view.follow(view.robot);
  say('👀');
  const r = await client.run(runLevel, level.startCode);
  if (id !== runId) return; // Run, Stop or a level change took over and set the stage themselves
  await replayer.play(r.events);
  if (id === runId) setStage(runLevel);
}

const PLACE_FAIL = { full: 'placeFull', none: 'placeNone', edge: 'outside' } as const;
const DIG_FAIL = { empty: 'digEmpty', hard: 'digHard', edge: 'outside' } as const;

/** Kid-friendly text for a failed move, place or dig. */
function failText(e: RunEvent): string | null {
  // Where the kid carries blocks to place, water and holes are there to be filled, not avoided.
  const fill = runLevel.api.includes('place') && Object.keys(runLevel.inventory ?? {})[0];
  if (e.kind === 'move' && !e.ok && fill && (e.reason === 'water' || e.reason === 'hole')) return S.ui[`${e.reason}Place`](fill);
  if (e.kind === 'move' && !e.ok) return e.reason ? S.ui[e.reason] : null;
  if (e.kind === 'place' && !e.ok) return e.reason ? S.ui[PLACE_FAIL[e.reason]] : null;
  if (e.kind === 'dig' && !e.ok) return e.reason ? S.ui[DIG_FAIL[e.reason]] : null;
  return null;
}

const lastFail = (r: RunResult) => [...r.events].reverse().map(failText).find(Boolean);

function failMessage(r: RunResult): string {
  const g = runLevel.goal;
  const met = (goal: Goal) => isGoalMet({ ...runLevel, goal }, r.final, r.world, r.said);
  if (g.reach && !met({ reach: g.reach })) {
    if (r.events.some((e) => e.kind === 'move' && e.ok && e.to.x === g.reach!.x && e.to.y === g.reach!.y && e.to.z === g.reach!.z)) return S.ui.passed;
    return lastFail(r) ?? S.ui.notYet;
  }
  if (g.blocks && !met({ blocks: g.blocks })) return lastFail(r) ?? S.ui.unbuilt;
  return S.ui.wrongSay;
}

/** A line that is only the name of a function the code defines (`pillar` for `pillar()`): Python just looks at it and moves on. */
function bareCall(code: string): { name: string; line: number } | null {
  const lines = code.split('\n');
  for (const [, name] of code.matchAll(/^\s*def (\w+)\(/gm)) {
    const i = lines.findIndex((l) => l.trim() === name);
    if (i >= 0) return { name, line: i + 1 };
  }
  return null;
}

async function run() {
  editor.markError(null);
  // Empty code changes nothing: a replay already playing carries on instead of leaving the robot mid-board.
  if (!editor.getCode().trim()) return hud.log(S.ui.empty);
  const id = ++runId, code = editor.getCode();
  replayer.cancel();
  bubble.hidden = true;
  hud.clearLog();
  hud.hideResult();
  // One concrete level per run: the worker, the page world, the flag and the messages all use it.
  setStage(applyVariant(level, level.variants ? Math.floor(Math.random() * level.variants.length) : 0));
  hud.setRunning(true);
  const r = await client.run(runLevel, code);
  if (id !== runId) return;
  lastResult = r;
  hud.setRunning(false);
  view.follow(view.robot);
  // 2,000 events would take minutes to watch: skip the replay but keep the program's output.
  const tooMany = r.error?.type === 'TooManyActions';
  if (tooMany) for (const e of r.events) if (e.kind === 'print') hud.log(e.text);
  const how = await replayer.play(tooMany ? [] : r.events);
  if (how === 'cancelled' || id !== runId) return;
  if (r.error) {
    hud.log(r.error.ko, 'err');
    if (r.error.raw) hud.log(r.error.raw, 'raw');
    editor.markError(r.error.line);
  } else if (r.success) {
    const last = index === LEVELS.length - 1;
    say('🎉');
    sound.play('success');
    hintStep = 0;
    cheer = last ? 'npcAllDone' : 'npcSuccess';
    hud.setNpc(S.ui[cheer]);
    const stars = starsFor(level, code, r.events);
    progress = saveStars(progress, level.id, stars);
    refreshLevels();
    // Short enough for 3 stars but a failed action took one: say that, not "fewer lines".
    const why = stars < starsFor(level, code) ? S.ui.cleanRun : stars < 3 ? S.ui.moreStars(level.stars[0]) : '';
    const lines = `${S.ui.lines(countLines(code))}${why && ` ${why}`}`;
    hud.showResult({ stars: starText(stars), lead: S.ui.success, lines, tail: last ? S.ui.allDone : '' }, last ? undefined : () => load(index + 1));
  } else {
    const bare = bareCall(code);
    if (bare) editor.markError(bare.line);
    const msg = bare ? S.ui.callParens(bare.name) : failMessage(r);
    say(msg);
    hud.log(msg);
  }
}

hud.onRun(run);
hud.onPick((id) => load(LEVELS.findIndex((l) => l.id === id)));
hud.onSpeed(() => {
  fast = !fast;
  replayer.setSpeed(fast ? 150 : 300);
  hud.setSpeed(fast ? '×2' : '×1');
  try { localStorage.setItem('pyblock.speed', fast ? '2' : '1'); } catch {}
});
hud.setSound(!sound.muted);
hud.onSound(() => {
  sound.muted = !sound.muted;
  hud.setSound(!sound.muted);
  try { localStorage.setItem('pyblock.sound', sound.muted ? 'off' : 'on'); } catch {}
});
hud.onLang((l: Lang) => {
  setLang(l);
  document.documentElement.lang = l;
  try { localStorage.setItem('pyblock.lang', l); } catch {} // storage can be blocked in the viewer frame
  hud.relabel(l);
  showLevelText();
});
hud.onStop(() => {
  runId++;
  client.stop();
  replayer.cancel();
  placeRobot(shown); // no robot left mid-step, mid-turn or tilted from a bonk
  hud.setRunning(false);
  if (ghost) return setStage(runLevel); // a stopped demo leaves nothing behind
  hud.log(S.ui.stopped);
});
hud.onHint(() => {
  hintStep = Math.min(3, hintStep + 1);
  cheer = null;
  showLevelText();
  // The kid's own run keeps going: a hint pressed during it is text only.
  const kidRun = !ghost && (replayer.playing || client.busy);
  if (hintStep === 2 && level.demo && !kidRun) playDemo();
});
load(index);

let last = performance.now();
const head = new THREE.Vector3();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!touch) controls.update(dt);
  if (controls.moving) view.follow(view.avatar);
  replayer.update(dt * 1000);
  if (!bubble.hidden) {
    const p = view.worldToScreen(head.copy(view.robot.position).setY(view.robot.position.y + 1.35));
    if (now > bubbleUntil || !p) bubble.hidden = true;
    else {
      // Keep the whole bubble inside the 3D view even when the robot is near its edge.
      const half = bubble.offsetWidth / 2 + 4, h = bubble.offsetHeight + 4;
      bubble.style.transform = `translate(${Math.min(Math.max(p.x, half), canvas.clientWidth - half)}px, ${Math.min(Math.max(p.y, h), canvas.clientHeight - 4)}px) translate(-50%, -100%)`;
    }
  }
  view.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook (e2e): handles to the live scene, and load() to enter a level again.
Object.assign(window, { __pyblock: { view, load, replayer, get levelIndex() { return index; }, get shown() { return shown; }, get lastResult() { return lastResult; }, get runLevel() { return runLevel; }, get world() { return world; }, get inv() { return inv; } } });
