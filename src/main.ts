import * as THREE from 'three';
import { LEVELS } from './levels';
import { Replayer } from './play/replayer';
import { PyClient } from './python/client';
import { createAvatarControls } from './render/avatar';
import { createScene } from './render/scene';
import { buildWorld } from './shared/rules';
import type { BotState, Facing, Level, RunEvent, RunResult } from './shared/types';
import type { World } from './shared/world';
import { createEditor } from './ui/editor';
import { createHud } from './ui/hud';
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
let index = Math.max(0, LEVELS.findIndex((l) => l.id === Number(new URLSearchParams(location.search).get('level'))));
let level: Level, world: World, shown: BotState;
let runId = 0; // bumped whenever a run is superseded (new run, stop, level change)
let bubbleUntil = 0;
let lastResult: RunResult | null = null;

// Phones and tablets have no keyboard to walk with: hide the avatar and keep the camera on the robot.
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
view.avatar.visible = !touch;
const controls = createAvatarControls({ avatar: view.avatar, orbit: view.orbit, canvas, getWorld: () => world, getSpawn: () => level.player });
const yawOf = (f: Facing) => (-f * Math.PI) / 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function placeRobot(b: BotState) {
  shown = { pos: { ...b.pos }, facing: b.facing };
  view.robot.position.set(b.pos.x + 0.5, b.pos.y, b.pos.z + 0.5);
  view.robot.rotation.set(0, yawOf(b.facing), 0);
}

function say(text: string, ms = 2500) {
  bubble.textContent = text;
  bubble.hidden = false;
  bubbleUntil = performance.now() + ms;
}

/** Draws one recorded event at progress t (0→1); t === 1 commits it to `shown`. */
function apply(ev: RunEvent, t: number) {
  const r = view.robot;
  if (ev.kind === 'move') {
    const { from, to } = ev;
    if (ev.ok) {
      const hop = Math.sin(Math.PI * t) * (to.y !== from.y ? 0.5 : 0.08);
      r.position.set(lerp(from.x, to.x, t) + 0.5, lerp(from.y, to.y, t) + hop, lerp(from.z, to.z, t) + 0.5);
    } else {
      // "Bonk": a small hop and a wobble in place.
      r.position.set(from.x + 0.5, from.y + Math.sin(Math.PI * t) * 0.15, from.z + 0.5);
      r.rotation.z = Math.sin(t * Math.PI * 4) * 0.2 * (1 - t);
    }
    if (t === 1) {
      shown.pos = { ...to };
      r.rotation.z = 0;
    }
  } else if (ev.kind === 'turn') {
    const a = yawOf(shown.facing), d = yawOf(ev.facing) - a;
    r.rotation.y = a + Math.atan2(Math.sin(d), Math.cos(d)) * t;
    if (t === 1) shown.facing = ev.facing;
  }
}

const replayer = new Replayer({
  apply,
  onLine: (n) => editor.highlightLine(n),
  onSay: (t) => (say(t), hud.log(`🤖 ${t}`)),
  onPrint: (t) => hud.log(t),
});

function load(i: number) {
  runId++;
  replayer.cancel();
  client.stop();
  index = i;
  level = LEVELS[i];
  world = buildWorld(level);
  view.setWorld(world);
  placeRobot(level.bot);
  view.flag.position.set(level.goal.at.x + 0.5, level.goal.at.y, level.goal.at.z + 0.5);
  controls.place(level.player);
  view.orbit.yaw = yawOf(level.bot.facing) + 0.35; // start behind the robot so "forward" points into the screen
  view.follow(touch ? view.robot : view.avatar);
  view.snap();
  bubble.hidden = true;
  showLevelText();
  hud.hideResult();
  hud.clearLog();
  hud.setRunning(false);
  editor.setCode(level.startCode);
}

function showLevelText() {
  hud.setTitle(S.ui.level(level.id, S.levels[level.id].title));
  hud.setNpc(S.levels[level.id].npc);
}

function failMessage(r: RunResult): string {
  const g = level.goal.at;
  if (r.events.some((e) => e.kind === 'move' && e.ok && e.to.x === g.x && e.to.y === g.y && e.to.z === g.z)) return S.ui.passed;
  const last = [...r.events].reverse().find((e) => e.kind === 'move' && !e.ok);
  return last?.kind === 'move' && last.reason ? S.ui[last.reason] : S.ui.notYet;
}

async function run() {
  const id = ++runId;
  replayer.cancel();
  placeRobot(level.bot);
  bubble.hidden = true;
  hud.clearLog();
  hud.hideResult();
  editor.markError(null);
  if (!editor.getCode().trim()) return hud.log(S.ui.empty);
  hud.setRunning(true);
  const r = await client.run(level, editor.getCode());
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
    hud.setNpc(last ? S.ui.npcAllDone : S.ui.npcSuccess);
    hud.showResult({ success: true, message: last ? `${S.ui.success} ${S.ui.allDone}` : S.ui.success }, last ? undefined : () => load(index + 1));
  } else {
    const msg = failMessage(r);
    say(msg);
    hud.log(msg);
  }
}

hud.onRun(run);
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
  hud.setRunning(false);
  hud.log(S.ui.stopped);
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
    // Keep the bubble inside the 3D view even when the robot is near its edge.
    else bubble.style.transform = `translate(${Math.min(Math.max(p.x, 70), canvas.clientWidth - 70)}px, ${Math.max(p.y, 40)}px) translate(-50%, -100%)`;
  }
  view.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook (e2e): read-only handles to the live scene.
Object.assign(window, { __pyblock: { view, get levelIndex() { return index; }, get shown() { return shown; }, get lastResult() { return lastResult; } } });
