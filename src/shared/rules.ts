import { BLOCKS, Block, blockByName, isSolid } from './blocks';
import type { BotState, Facing, Inventory, Level, RunEvent, Vec3 } from './types';
import { World } from './world';

/** Forward step (dx, dz) for each Facing. */
export const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function buildWorld(level: Level): World {
  const w = new World(level.size);
  for (const f of level.fills) w.fill(f.from, f.to, f.block);
  return w;
}

export type StepResult = { ok: true; to: Vec3 } | { ok: false; reason: 'wall' | 'edge' | 'hole' | 'water' };

/** Robot movement rules from spec §6.4: climbs or drops one block, never more; water is not standable. */
export function stepForward(w: World, bot: BotState, dir: 'forward' | 'back'): StepResult {
  const [dx, dz] = DIRS[bot.facing];
  const s = dir === 'forward' ? 1 : -1;
  const { x, y, z } = bot.pos;
  const tx = x + dx * s, tz = z + dz * s;
  if (tx < 0 || tz < 0 || tx >= w.size.x || tz >= w.size.z) return { ok: false, reason: 'edge' };
  if (isSolid(w.get(tx, y, tz))) {
    return y + 1 < w.size.y && !isSolid(w.get(tx, y + 1, tz)) && !isSolid(w.get(x, y + 1, z))
      ? { ok: true, to: { x: tx, y: y + 1, z: tz } }
      : { ok: false, reason: 'wall' };
  }
  if (isSolid(w.get(tx, y - 1, tz))) return { ok: true, to: { x: tx, y, z: tz } };
  if (isSolid(w.get(tx, y - 2, tz))) return { ok: true, to: { x: tx, y: y - 1, z: tz } };
  return { ok: false, reason: w.get(tx, y - 1, tz) === Block.Water || w.get(tx, y - 2, tz) === Block.Water ? 'water' : 'hole' };
}

export type Where = 'forward' | 'up' | 'down';

/** The cell a place/dig/look works on: the cell in front, at the same height, one up, or one down. */
export function targetCell(bot: BotState, where: Where): Vec3 {
  const [dx, dz] = DIRS[bot.facing];
  const { x, y, z } = bot.pos;
  return { x: x + dx, y: y + (where === 'up' ? 1 : where === 'down' ? -1 : 0), z: z + dz };
}

/** Places into air or water (water is overwritten). Uses one block unless the inventory is Infinity. */
export function place(w: World, bot: BotState, inv: Inventory, name: string, where: Where):
  { ok: true; at: Vec3 } | { ok: false; at: Vec3; reason: 'full' | 'none' | 'edge' } {
  const at = targetCell(bot, where);
  if (!w.inBounds(at.x, at.y, at.z)) return { ok: false, at, reason: 'edge' };
  if (isSolid(w.get(at.x, at.y, at.z))) return { ok: false, at, reason: 'full' };
  const b = blockByName(name);
  if (b === undefined || !(inv[name] > 0)) return { ok: false, at, reason: 'none' };
  w.set(at.x, at.y, at.z, b);
  if (inv[name] !== Infinity) inv[name]--;
  return { ok: true, at };
}

/** Digs a solid block into the inventory. The goal block is too hard to dig. */
export function dig(w: World, bot: BotState, inv: Inventory, where: Where):
  { ok: true; at: Vec3; block: string } | { ok: false; at: Vec3; reason: 'empty' | 'hard' | 'edge' } {
  const at = targetCell(bot, where);
  if (!w.inBounds(at.x, at.y, at.z)) return { ok: false, at, reason: 'edge' };
  const b = w.get(at.x, at.y, at.z);
  if (!isSolid(b)) return { ok: false, at, reason: 'empty' };
  if (b === Block.Goal) return { ok: false, at, reason: 'hard' };
  const block = BLOCKS[b].name;
  w.set(at.x, at.y, at.z, Block.Air);
  inv[block] = (inv[block] ?? 0) + 1;
  return { ok: true, at, block };
}

/** Name of the block the robot would work on; out-of-map cells read as air. */
export function look(w: World, bot: BotState, where: Where): string {
  const { x, y, z } = targetCell(bot, where);
  return BLOCKS[w.get(x, y, z)].name;
}

export function turn(f: Facing, side: 'left' | 'right'): Facing {
  return ((f + (side === 'right' ? 1 : 3)) % 4) as Facing;
}

export function isGoalMet(level: Level, bot: BotState, world: World, said: string | null): boolean {
  const { reach, blocks, say } = level.goal;
  if (!reach && !blocks && say === undefined) return false;
  if (reach && (reach.x !== bot.pos.x || reach.y !== bot.pos.y || reach.z !== bot.pos.z)) return false;
  if (blocks && !blocks.every((b) => world.get(b.at.x, b.at.y, b.at.z) === b.block)) return false;
  return say === undefined || said?.trim() === say.trim();
}

/** The concrete level for one run: variant i's fills go after the base fills and its goal overrides. */
export function applyVariant(level: Level, i: number): Level {
  const v = level.variants?.[i];
  return { ...level, fills: [...level.fills, ...(v?.fills ?? [])], goal: { ...level.goal, ...v?.goal } };
}

/** Statements on one line, so `a; b; c` is three: the pieces between `;` that have code, outside strings and comments. */
const statements = (line: string) => line.replace(/'(\\.|[^'\\])*'|"(\\.|[^"\\])*"/g, '""').split('#')[0].split(';').filter((s) => s.trim()).length;
// shortcut: every line of a multi-line string or docstring counts as code; switch to a tokenizer if stars feel unfair
export const countLines = (code: string) => code.split('\n').reduce((n, l) => n + statements(l), 0);

/** 3 stars need a short program and a clean run: any failed move, place or dig caps them at 2 (failed actions cost nothing, so blind ones would win). */
export function starsFor(level: Level, code: string, events: RunEvent[] = []): 1 | 2 | 3 {
  const n = countLines(code);
  const stars = n <= level.stars[0] ? 3 : n <= level.stars[1] ? 2 : 1;
  return stars === 3 && events.some((e) => 'ok' in e && !e.ok) ? 2 : stars;
}
