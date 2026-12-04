import { beforeAll, expect, test } from 'bun:test';
import { LEVELS } from '../src/levels';
import { Block, isSolid } from '../src/shared/blocks';
import { applyVariant, buildWorld, starsFor } from '../src/shared/rules';
import type { Level, RunEvent } from '../src/shared/types';
import { TABLES } from '../src/ui/strings';
import { getRunner } from './fixtures';

let r: Awaited<ReturnType<typeof getRunner>>;
beforeAll(async () => { r = await getRunner(); });

/** The bot commands, syntax keywords and quoted values in some code. Commands first used on a level must so be on that level. */
const needs = (code: string) => [...new Set([...code.matchAll(/bot\.\w+|\b(?:for|if|else|while|def)\b|[!=]=|"[^"]*"/g)].map((m) => m[0]))];

/** Every concrete level a run can pick. */
const variantsOf = (l: Level) => (l.variants ?? [null]).map((_, i) => applyVariant(l, i));

test('levels are 1 to 12 in order', () => {
  expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

for (const level of LEVELS) {
  const runs = variantsOf(level);

  test(`level ${level.id}: the reference solves every variant with 3 stars and no failed action`, () => {
    for (const [i, l] of runs.entries()) {
      const res = r.run(l, level.reference);
      expect(res.error, `variant ${i}`).toBeNull();
      expect(res.success, `variant ${i}`).toBe(true);
      expect(res.events.filter((e) => 'ok' in e && !e.ok), `variant ${i}`).toEqual([]);
      expect(starsFor(level, level.reference, res.events), `variant ${i}`).toBe(3);
    }
  });

  test(`level ${level.id}: start code runs but solves no variant`, () => {
    for (const [i, l] of runs.entries()) {
      const res = r.run(l, level.startCode);
      expect(res.error, `variant ${i}`).toBeNull();
      expect(res.success, `variant ${i}`).toBe(false);
    }
  });

  if (typeof level.demo === 'string') {
    const demo = level.demo;
    test(`level ${level.id}: the demo code differs from the reference, runs and solves no variant`, () => {
      expect(demo).not.toBe(level.reference);
      for (const [i, l] of runs.entries()) {
        const res = r.run(l, demo);
        expect(res.error, `variant ${i}`).toBeNull();
        expect(res.success, `variant ${i}`).toBe(false);
      }
    });
  }

  if (level.demo)
    test(`level ${level.id}: the demo shows something happen on variant 0 (a move, place, dig or say)`, () => {
      const res = r.run(runs[0], typeof level.demo === 'string' ? level.demo : level.startCode);
      expect(res.events.some((e) => e.kind === 'say' || ('ok' in e && e.ok))).toBe(true);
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

  test(`level ${level.id}: the start code, its chips or the bag show every command, keyword and value the reference needs`, () => {
    const shown = needs([level.startCode, ...level.chips, ...Object.keys(level.inventory ?? {}).map((k) => `"${k}"`)].join('\n'));
    for (const n of needs(level.reference)) expect(shown, n).toContain(n);
  });

  test(`level ${level.id}: every chip has a meaning`, () => {
    expect(level.chips.length).toBeGreaterThan(0);
    for (const c of level.chips) expect(TABLES.ko.chips[c]?.trim(), c).toBeTruthy();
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

test('no level offers bot.count, which no level teaches; level 9 asks for a different number in each variant', () => {
  const l9 = LEVELS.find((l) => l.id === 9)!;
  for (const l of LEVELS) expect(l.api, `level ${l.id}`).not.toContain('count');
  expect(new Set(variantsOf(l9).map((l) => l.goal.say)).size).toBe(variantsOf(l9).length);
});

/** What each new idea's demo must show on variant 0. */
const DEMO_SHOWS: Record<number, (e: RunEvent) => boolean> = {
  4: (e) => e.kind === 'dig' && e.ok,
  7: (e) => e.kind === 'place' && e.ok,
  8: (e) => e.kind === 'move' && e.ok,
  9: (e) => e.kind === 'say' && Number(e.text) > 0,
};
for (const [id, shows] of Object.entries(DEMO_SHOWS))
  test(`level ${id}: the demo shows the new command at work`, () => {
    const level = LEVELS[+id - 1];
    expect(r.run(applyVariant(level, 0), level.demo as string).events.some(shows)).toBe(true);
  });

const lines = (...l: string[]) => l.join('\n') + '\n';
const times = (n: number, code: string) => code.repeat(n);
const COUNTS = [2, 3, 4, 5, 6];
/** Level 11: a pillar on the robot's right, written out without a function. */
const PILLAR = ['bot.turn("right")', 'bot.place("stone")', 'bot.place("stone", "up")', 'bot.turn("left")'];
/** Level 12: one colour stretch of the bridge as a loop, without a function. */
const BRIDGE = (c: string, n: number) => [`for i in range(${n}):`, `    bot.place("${c}", "down")`, '    bot.move()'];

/**
 * Each level's new idea (every pattern must be in the reference) and programs that skip it:
 * each such program must fail on some variant or earn at most 2 stars, so the idea is the way to 3 stars.
 */
const CONCEPTS: Record<number, { uses: RegExp[]; cheats: string[] }> = {
  4: {
    uses: [/bot\.place\(/, /bot\.dig\(/],
    cheats: [lines('bot.move("forward", 6)'), lines('bot.move("forward", 2)', 'bot.place("plank", "down")', 'bot.move("forward", 4)')],
  },
  5: {
    uses: [/^for /m],
    cheats: [times(6, lines('bot.place("plank", "down")', 'bot.move()')) + lines('bot.move()'), lines('bot.move("forward", 7)')],
  },
  6: {
    uses: [/^for /m],
    cheats: [times(3, lines('bot.move()', 'bot.turn("right")', 'bot.move()', 'bot.turn("left")'))],
  },
  7: {
    uses: [/\bif\b/, /\belse:/],
    cheats: [
      lines('for i in range(8):', '    bot.dig()', '    bot.place("plank", "down")', '    bot.move()', 'bot.move()'),
      lines('for i in range(8):', '    bot.place("plank", "down")', '    bot.dig()', '    bot.move()', 'bot.move()'),
      ...[9, 10, 11, 12, 13].map((n) => lines(`for i in range(${n}):`, '    bot.place("plank", "down")', '    bot.move()', '    bot.dig()')),
      ...[9, 10, 11, 12, 13].map((n) => lines(`for i in range(${n}):`, '    bot.move()', '    bot.dig()', '    bot.place("plank", "down")')),
      lines('bot.move("forward", 9)'),
      // No else: failed places are free no-ops, so these solve every variant; only the clean-run rule keeps them from 3 stars.
      lines('for i in range(8):', '    if bot.look() == "ore":', '        bot.dig()', '    bot.place("plank", "down")', '    bot.move()', 'bot.move()'),
      lines('for i in range(9):', '    if bot.look() == "ore": bot.dig()', '    bot.place("plank", "down")', '    bot.move()'),
    ],
  },
  8: {
    uses: [/^while /m],
    cheats: [
      lines('bot.move("forward", 99)'),
      lines('for i in range(12):', '    bot.move()'),
      ...[5, 7, 9].map((n) => lines(`bot.move("forward", ${n})`)),
      lines('for i in range(12):', '    if bot.look() != "brick":', '        bot.move()'),
    ],
  },
  9: {
    uses: [/^\s+(\w+) = \1 \+ 1$/m],
    cheats: COUNTS.flatMap((n) => [
      lines('for i in range(8):', '    bot.dig()', '    bot.move()', `bot.say(${n})`),
      lines('bot.move("forward", 8)', `bot.say(${n})`),
    ]),
  },
  10: {
    uses: [/\[".*"\]/],
    cheats: [['red', 'orange', 'yellow', 'green', 'blue'].map((c) => lines(`bot.place("${c}")`, 'bot.move("back")')).join('')],
  },
  11: {
    uses: [/^def \w+\(\):/m],
    cheats: [
      lines('for i in range(3):', '    bot.place("stone")', '    bot.place("stone", "up")', '    bot.turn("right")', '    bot.move("forward", 2)', '    bot.turn("left")'),
      times(3, lines('bot.place("stone")', 'bot.place("stone", "up")', 'bot.turn("right")', 'bot.move("forward", 2)', 'bot.turn("left")')),
      lines('for i in range(3):', ...PILLAR.map((l) => '    ' + l), '    bot.move("forward", 3)'),
      lines('for d in [3, 2, 1]:', ...PILLAR.map((l) => '    ' + l), '    bot.move("forward", d)'),
      lines('for i in range(2):', ...PILLAR.map((l) => '    ' + l), '    bot.move("forward", 3)', 'bot.move("back", 3)', 'bot.turn("left")', 'bot.move("forward", 2)', ...PILLAR),
      lines(...PILLAR, 'bot.move("forward", 3)', ...PILLAR, 'bot.turn("left")', 'bot.move("forward", 2)', ...PILLAR),
    ],
  },
  12: {
    uses: [/^def \w+\(\w+, \w+\):/m],
    cheats: [
      lines('colors = ["red", "red", "red", "blue", "blue", "yellow"]', 'for c in colors:', '    bot.place(c)', '    bot.move("back")'),
      [['red', 3], ['blue', 2], ['yellow', 1]].map(([c, n]) => lines(`for i in range(${n}):`, `    bot.place("${c}")`, '    bot.move("back")')).join(''),
      lines('colors = ["red", "red", "red", "blue", "blue", "yellow"]', 'for c in colors:', '    bot.place(c, "down")', '    bot.move()'),
      lines(...BRIDGE('red', 3), 'bot.turn("right")', ...BRIDGE('blue', 2), 'bot.turn("left")', ...BRIDGE('yellow', 1)),
      ...['right', 'left'].map((t) => lines('n = 3', 'for c in ["red", "blue", "yellow"]:', '    for i in range(n):', '        bot.place(c, "down")', '        bot.move()', `    bot.turn("${t}")`, '    n = n - 1')),
      lines(...['red', 'red', 'red'].flatMap((c) => [`bot.place("${c}", "down")`, 'bot.move()']), 'bot.turn("right")',
        ...['blue', 'blue'].flatMap((c) => [`bot.place("${c}", "down")`, 'bot.move()']), 'bot.turn("left")', 'bot.place("yellow", "down")', 'bot.move()'),
    ],
  },
};

for (const [id, { uses, cheats }] of Object.entries(CONCEPTS)) {
  const level = LEVELS[+id - 1];
  test(`level ${id}: the reference uses the level's new idea`, () => {
    for (const re of uses) expect(level.reference).toMatch(re);
  });
  test(`level ${id}: programs without the new idea fail a variant or earn at most 2 stars`, () => {
    for (const code of cheats) {
      expect(uses.every((re) => re.test(code)), code).toBe(false);
      const res = variantsOf(level).map((l) => r.run(l, code));
      expect(res.every((x) => x.success) && res.some((x) => starsFor(level, code, x.events) === 3), code).toBe(false);
    }
  });
}

test('level 12: the call chip is an example, not a line of the answer: the chips as they come do not solve it (D10)', () => {
  const l = LEVELS[11], call = l.chips.find((c) => c.startsWith('bridge('))!;
  expect(l.reference).not.toContain(call);
  const pasted = `${l.startCode}bot.turn("right")\n${call}\nbot.turn("left")\nbridge("yellow", 1)\n`;
  expect(r.run(l, pasted).success).toBe(false);
  // The same lines with the chip's values changed are the reference: 3 stars.
  expect(pasted.replace(call, 'bridge("blue", 2)')).toBe(l.reference);
  expect(TABLES.ko.chips[call]).toEndWith('(값은 예시예요. 필요한 만큼 바꿔요.)');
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
