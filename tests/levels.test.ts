import { beforeAll, expect, test } from 'bun:test';
import { LEVELS } from '../src/levels';
import { Block, isSolid } from '../src/shared/blocks';
import { buildWorld } from '../src/shared/rules';
import { getRunner } from './fixtures';

let r: Awaited<ReturnType<typeof getRunner>>;
beforeAll(async () => { r = await getRunner(); });

test('levels are 1, 2, 3 in order', () => {
  expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3]);
});

for (const level of LEVELS) {
  test(`level ${level.id}: reference solution succeeds`, () => {
    const res = r.run(level, level.reference);
    expect(res.error).toBeNull();
    expect(res.success).toBe(true);
  });

  test(`level ${level.id}: start code runs but does not solve it`, () => {
    const res = r.run(level, level.startCode);
    expect(res.error).toBeNull();
    expect(res.success).toBe(false);
  });

  test(`level ${level.id}: robot and player stand on solid ground in empty cells`, () => {
    const w = buildWorld(level);
    for (const p of [level.bot.pos, level.player]) {
      expect(isSolid(w.get(p.x, p.y, p.z))).toBe(false);
      expect(isSolid(w.get(p.x, p.y - 1, p.z))).toBe(true);
    }
  });

  test(`level ${level.id}: a goal block marks the goal`, () => {
    const a = level.goal.reach!;
    expect(buildWorld(level).get(a.x, a.y - 1, a.z)).toBe(Block.Goal);
  });
}

for (const level of LEVELS) {
  test(`level ${level.id}: the player start has solid ground all around`, () => {
    const w = buildWorld(level), p = level.player;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) expect(isSolid(w.get(p.x + dx, p.y - 1, p.z + dz))).toBe(true);
  });
}
