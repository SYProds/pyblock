import { Block, isSolid } from './blocks';
import type { BotState, Facing, Level, Vec3 } from './types';
import { World } from './world';

const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function buildWorld(level: Level): World {
  const w = new World(level.size);
  for (const f of level.fills) w.fill(f.from, f.to, f.block);
  return w;
}

export type StepResult = { ok: true; to: Vec3 } | { ok: false; reason: 'wall' | 'edge' | 'water' };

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
  return { ok: false, reason: w.get(tx, y - 1, tz) === Block.Water || w.get(tx, y - 2, tz) === Block.Water ? 'water' : 'edge' };
}

export function turn(f: Facing, side: 'left' | 'right'): Facing {
  return ((f + (side === 'right' ? 1 : 3)) % 4) as Facing;
}

export function isGoalMet(level: Level, bot: BotState): boolean {
  const a = level.goal.at, p = bot.pos;
  return a.x === p.x && a.y === p.y && a.z === p.z;
}
