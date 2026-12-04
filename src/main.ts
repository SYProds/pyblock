import * as THREE from 'three';
import { LEVELS } from './levels';
import { atLine, explain, text, type Msg } from './play/feedback';
import { Replayer, replayed } from './play/replayer';
import { createSound } from './play/sound';
import { PyClient } from './python/client';
import { createAvatarControls } from './render/avatar';
import { createScene, type Insets } from './render/scene';
import { Block, blockByName } from './shared/blocks';
import { applyVariant, buildWorld, countLines, starsFor } from './shared/rules';
import type { BotState, Facing, Level, RunEvent, RunResult } from './shared/types';
import type { World } from './shared/world';
import { chipWhere } from './ui/chips';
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
let chip: string | null = null; // the chip whose meaning the NPC box shows, until the next run, hint or level
let chipMissed = false; // that chip put nothing in: the NPC box also says where to tap, or why not
let ghost = false; // a demo is playing: the robot is see-through
let fresh = true; // the stage is as the level (or the variant that ran) starts: nothing for ⏪ to put back
let demoLines: string[] = []; // the code the demo runs, for its captions
const demoSeen = new Set<number>(); // levels whose demo played on entry this page session

// Phones and tablets have no keyboard to walk with: the avatar never shows there and the camera stays on the robot.
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const controls = createAvatarControls({ avatar: view.avatar, orbit: view.orbit, canvas, getWorld: () => world, getSpawn: () => level.player });
const yawOf = (f: Facing) => (-f * Math.PI) / 2;
const startDist = view.orbit.dist, startPitch = view.orbit.pitch;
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
  showNote();
}

let helpUntil = 0; // the controls line shows until then
/** The line over the 3D view: how to look around, or the demo banner while a demo plays. */
const showNote = () => hud.setNote(performance.now() < helpUntil ? (touch ? S.ui.controlsTouch : S.ui.controls) : ghost ? S.ui.demo : null);
function help() {
  helpUntil = performance.now() + 5000;
  showNote();
  setTimeout(showNote, 5050);
}
// How to look around shows once at the first level start of the page (after its demo), and once at the first touch of the view or walk.
let helpedAtStart = false, touched = false;
const helpAtStart = () => helpedAtStart || ((helpedAtStart = true), help());
const helpAtTouch = () => touched || ((touched = true), help());
canvas.addEventListener('pointerdown', helpAtTouch);

const [topOverlays, bottomOverlays] = [['tools', 'inv'], ['title', 'result', 'note']].map((ids) => ids.map((id) => document.getElementById(id)!));
/** How far the overlays reach into the 3D view from its top and from its bottom (each as a full-width band), plus a margin. */
function insets(): Insets {
  const s = canvas.getBoundingClientRect(), m = 12, ins = { top: m, bottom: m, left: m, right: m };
  const shown = (o: HTMLElement) => !o.hidden && o.offsetParent !== null; // offsetParent: not display: none
  for (const o of topOverlays) if (shown(o)) ins.top = Math.max(ins.top, o.getBoundingClientRect().bottom - s.top + m);
  for (const o of bottomOverlays) if (shown(o)) ins.bottom = Math.max(ins.bottom, s.bottom - o.getBoundingClientRect().top + m);
  return ins;
}

/** Builds the world, goal and robot of one concrete level from scratch; the robot is solid again (ends any demo). */
function setStage(l: Level) {
  runLevel = l;
  world = buildWorld(l);
  view.setWorld(world);
  view.setGoal(l.goal);
  placeRobot(l.bot);
  setGhost(false);
  fresh = true;
  inv = { ...l.inventory };
  showInv();
}

function showInv() {
  hud.setInv(runLevel.inventory ? Object.entries(inv) : null);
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
  if (t === 1 && (ev.kind === 'turn' || ('ok' in ev && ev.ok))) fresh = false;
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
  // The demo may run other code than the editor's: each of its lines is said over the robot instead of marked in the editor.
  onLine: (n) => (ghost ? n && say(demoLines[n - 1].trim(), 1200) : editor.highlightLine(n)),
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
  view.avatar.visible = false; // until the kid walks: it would stand on the path
  view.orbit.yaw = yawOf(level.bot.facing) + (level.cameraYaw ?? 0.35); // start behind the robot so "forward" points into the screen
  view.orbit.pitch = startPitch;
  view.orbit.dist = startDist; // no zoom: the camera frames the robot, the flag and the ghost boxes
  view.follow(view.robot);
  view.snap();
  bubble.hidden = true;
  hintStep = 0;
  cheer = null;
  chip = null;
  showLevelText();
  hud.setChips(level.chips, (c) => {
    chipMissed = !editor.insert(c);
    chip = c;
    hud.openNpc(chipMissed); // on a phone, nothing went in: the whole box shows, the meaning and then where to tap
    showLevelText();
  });
  hud.newLevel();
  refreshLevels();
  hud.hideResult();
  hud.clearLog(true);
  hud.setRunning(false);
  editor.setCode(level.startCode);
  if (level.demo && !demoSeen.has(level.id)) {
    demoSeen.add(level.id);
    playDemo().then((done) => done && helpAtStart()); // not over a run or a level that cut the demo short
  } else helpAtStart();
}

function showLevelText() {
  const t = S.levels[level.id];
  hud.setTitle(S.ui.level(level.id, t.title), S.ui.starGoal(level.stars[0]));
  hud.setSpeed(fast ? '×2' : '×1');
  // The goal stays; under it, what the kid last asked for: a chip's meaning or a hint.
  const hint = hintStep && `💡 ${hintStep}/3${hintStep === 3 ? ` — ${S.ui.lastHint}:` : ''} ${t.hints[hintStep - 1]}`;
  // A chip's meaning first (a phone shows the first two lines), then, if it found no spot, where to tap or why not.
  hud.setNpc(cheer ? S.ui[cheer] : t.npc, chip ? `${chip} → ${S.chips[chip]}${chipMissed ? `\n${chipWhere(editor.getCode(), chip)}` : ''}` : hint || '');
}

/**
 * Plays the demo code once on variant 0 with a see-through robot, then puts the level back (spec §6.2). Not a run: no result or message.
 * True when it played to the end; false when Run, Stop or a level change cut it short.
 */
async function playDemo() {
  const id = ++runId;
  replayer.cancel();
  hud.setRunning(false);
  hud.hideResult();
  setStage(applyVariant(level, 0));
  setGhost(true);
  view.follow(view.robot);
  const code = typeof level.demo === 'string' ? level.demo : level.startCode;
  demoLines = code.split('\n');
  const r = await client.run(runLevel, code);
  if (id !== runId) return false; // Run, Stop or a level change took over and set the stage themselves
  await replayer.play(r.events, true);
  await new Promise((done) => setTimeout(done, 800)); // the end of the demo stays a moment
  if (id !== runId) return false;
  setStage(runLevel);
  view.snap(); // the robot jumps back, and so does the camera: no sweep with the robot half out of view
  bubble.hidden = true; // its last caption goes with it
  return true;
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
  cheer = null; // a success line from an earlier run must not stay over this one
  chip = null;
  hud.openNpc(false);
  showLevelText();
  // One concrete level per run: the worker, the page world, the flag and the messages all use it.
  setStage(applyVariant(level, level.variants ? Math.floor(Math.random() * level.variants.length) : 0));
  hud.setRunning(true);
  const r = await client.run(runLevel, code);
  if (id !== runId) return;
  lastResult = r;
  hud.setRunning(false);
  view.follow(view.robot);
  // A long runaway run replays its first steps only (see replayed); the cap's remaining output still goes to the console.
  const tooMany = r.error?.type === 'TooManyActions';
  const how = await replayer.play(replayed(r));
  if (how === 'cancelled' || id !== runId) return;
  if (tooMany) for (const e of r.events.slice(30)) if (e.kind === 'print') hud.log(e.text);
  const msgs = explain(runLevel, code, r);
  /** A message for the console, led by the line of code it is about. */
  const withLine = (m: Msg) => atLine(code, m.line, m.top, text(m));
  if (r.error) {
    // An error's own line is marked; inside a function its text also names the call.
    hud.log(r.error.top ? atLine(code, r.error.line, r.error.top, r.error.ko) : r.error.ko, 'err');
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
    const clean = stars < starsFor(level, code);
    const why = clean ? S.ui.cleanRun : stars < 3 ? S.ui.moreStars(level.stars[0]) : '';
    const lines = `${S.ui.lines(countLines(code))}${why && ` ${why}`}`;
    // Which line failed goes in the tail: phones leave it out to keep the panel one row, and show it in the console below.
    const tail = [clean ? withLine(msgs[0]) : '', last ? S.ui.allDone : ''].filter(Boolean).join(' ');
    hud.showResult({ stars: starText(stars), lead: S.ui.success, lines, tail }, last ? undefined : () => load(index + 1));
  }
  // A success lists its failed actions in run order; otherwise the most important goes last, where the short phone console stays scrolled.
  // The same message again (a line failing on every pass of a loop) is one line with how many times.
  const times = new Map<string, number>();
  for (const m of r.success ? msgs : [...msgs].reverse()) times.set(withLine(m), (times.get(withLine(m)) ?? 0) + 1);
  for (const [t, n] of times) hud.log(n > 1 ? `${t} (×${n})` : t);
  // The bubble says why the run stopped: the error, else the most important message.
  if (r.error) say(r.error.ko);
  else if (!r.success && msgs.length) say(text(msgs[0]));
  if (!r.error) editor.markError(msgs.find((m) => m.line)?.line ?? null); // an error marks its own line
}

hud.onRun(run);
hud.onReset(() => {
  const before = editor.getCode();
  editor.setCode(level.startCode);
  return before;
}, (code) => editor.setCode(code));
editor.onType(hud.endUndo);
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
  showNote();
});
hud.onStop(() => {
  // Nothing plays: ⏪ puts the stage back as the last run (or the level) began; the code and its marks stay.
  if (!ghost && !replayer.playing && !client.busy) {
    setStage(runLevel);
    hud.hideResult();
    bubble.hidden = true;
    return view.snap();
  }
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
  chip = null;
  hud.openNpc(true); // on a phone the whole hint shows, its code too, until the next run or chip
  showLevelText();
  // The kid's own run keeps going: a hint pressed during it is text only.
  const kidRun = !ghost && (replayer.playing || client.busy);
  // After a success the panel with its stars stays: the hint is text only.
  const won = hud.resultShown() && lastResult?.success;
  if (hintStep === 2 && level.demo && !kidRun && !won) playDemo();
});
load(index);

let last = performance.now();
const head = new THREE.Vector3();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!touch) controls.update(dt);
  if (controls.moving) {
    view.avatar.visible = true;
    view.follow(view.avatar);
    helpAtTouch();
  }
  replayer.update(dt * 1000);
  hud.setStop(ghost || replayer.playing || client.busy, fresh);
  const ins = insets();
  if (!bubble.hidden) {
    const p = view.worldToScreen(head.copy(view.robot.position).setY(view.robot.position.y + 1.35));
    if (now > bubbleUntil || !p) bubble.hidden = true;
    else {
      // Keep the whole bubble inside the 3D view and below the controls and the bag, even when the robot is near an edge.
      const half = bubble.offsetWidth / 2 + 4, h = bubble.offsetHeight + 4;
      bubble.style.transform = `translate(${Math.min(Math.max(p.x, half), canvas.clientWidth - half)}px, ${Math.min(Math.max(p.y, ins.top + h), canvas.clientHeight - 4)}px) translate(-50%, -100%)`;
    }
  }
  view.render(dt, ins);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook (e2e): handles to the live scene, and load() to enter a level again.
Object.assign(window, { __pyblock: { view, load, replayer, get levelIndex() { return index; }, get shown() { return shown; }, get lastResult() { return lastResult; }, get runLevel() { return runLevel; }, get world() { return world; }, get inv() { return inv; } } });
