import { beforeAll, expect, test } from 'bun:test';
import { LEVELS } from '../src/levels';
import { Block, isSolid } from '../src/shared/blocks';
import { applyVariant, buildWorld, starsFor } from '../src/shared/rules';
import type { Level } from '../src/shared/types';
import { TABLES } from '../src/ui/strings';
import { getRunner } from './fixtures';

let r: Awaited<ReturnType<typeof getRunner>>;
beforeAll(async () => { r = await getRunner(); });

/** Every concrete level a run can pick. */
const variantsOf = (l: Level) => (l.variants ?? [null]).map((_, i) => applyVariant(l, i));

test('levels are 1 to 12 in order', () => {
  expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

for (const level of LEVELS) {
  const runs = variantsOf(level);

  test(`level ${level.id}: the reference solves every variant with 3 stars`, () => {
    expect(starsFor(level, level.reference)).toBe(3);
    for (const [i, l] of runs.entries()) {
      const res = r.run(l, level.reference);
      expect(res.error, `variant ${i}`).toBeNull();
      expect(res.success, `variant ${i}`).toBe(true);
    }
  });

  test(`level ${level.id}: start code runs but solves no variant`, () => {
    for (const [i, l] of runs.entries()) {
      const res = r.run(l, level.startCode);
      expect(res.error, `variant ${i}`).toBeNull();
      expect(res.success, `variant ${i}`).toBe(false);
    }
  });

  test(`level ${level.id}: robot and player stand on solid ground in empty cells`, () => {
    for (const l of runs) {
      const w = buildWorld(l);
      for (const p of [l.bot.pos, l.player]) {
        expect(isSolid(w.get(p.x, p.y, p.z))).toBe(false);
        expect(isSolid(w.get(p.x, p.y - 1, p.z))).toBe(true);
      }
    }
  });

  test(`level ${level.id}: a goal block lies under every flag`, () => {
    for (const l of runs) {
      const a = l.goal.reach;
      if (a) expect(buildWorld(l).get(a.x, a.y - 1, a.z)).toBe(Block.Goal);
    }
  });

  test(`level ${level.id}: the api has every command the reference uses`, () => {
    for (const [, name] of level.reference.matchAll(/bot\.(\w+)/g)) expect(level.api).toContain(name as never);
  });

  test(`level ${level.id}: the player start has solid ground all around`, () => {
    for (const l of runs) {
      const w = buildWorld(l), p = l.player;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) expect(isSolid(w.get(p.x + dx, p.y - 1, p.z + dz))).toBe(true);
    }
  });
}

test('level 9 keeps bot.count locked and asks for a different number in each variant', () => {
  const l9 = LEVELS.find((l) => l.id === 9)!;
  expect(l9.api).not.toContain('count');
  expect(new Set(variantsOf(l9).map((l) => l.goal.say)).size).toBe(3);
});

for (const [lang, t] of Object.entries(TABLES))
  test(`${lang}: every level has a title, an NPC line and three hints`, () => {
    for (const { id } of LEVELS) {
      const s = t.levels[id];
      expect(s?.title.trim(), `${id}`).toBeTruthy();
      expect(s?.npc.trim(), `${id}`).toBeTruthy();
      expect(s?.hints.length, `${id}`).toBe(3);
      for (const h of s.hints) expect(h.trim(), `${id}`).toBeTruthy();
    }
  });
