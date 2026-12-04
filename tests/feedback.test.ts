import { afterEach, beforeAll, expect, test } from 'bun:test';
import { LEVELS } from '../src/levels';
import { explain, text, type Msg } from '../src/play/feedback';
import { applyVariant } from '../src/shared/rules';
import { LANGS, S, setLang, type Lang } from '../src/ui/strings';
import { getRunner } from './fixtures';

// Wrong programs from the failure-message audit (scratchpad audit/failures/cases.ts), run for real on the level they were written for.
let runner: Awaited<ReturnType<typeof getRunner>>;
beforeAll(async () => {
  runner = await getRunner();
});
afterEach(() => setLang('ko'));

/** Runs code on level id (variant v) and explains the result. */
function play(id: number, code: string, v = 0) {
  const level = applyVariant(LEVELS[id - 1], v);
  const r = runner.run(level, code);
  return { r, msgs: explain(level, code, r) };
}
const last = (m: Msg[]) => m[m.length - 1];

const L4_REF = LEVELS[3].reference;
const L4_STONE = L4_REF.replace('"plank"', '"stone"');
const L11_DEF = 'def pillar():\n    bot.turn("right")\n    bot.place("stone")\n    bot.place("stone", "up")\n    bot.turn("left")\n';

test('the first failed action is reported, not the last: L4 stone names the block, the bag and line 2', () => {
  const { msgs } = play(4, L4_STONE);
  expect(msgs[0]).toEqual({ key: 'placeNone', params: { block: 'stone', bag: 'plank 1' }, line: 2 });
  expect(text(msgs[0])).toContain('stone');
  expect(text(msgs[0])).toContain('plank 1');
});

test('reach: the wrong way (L1 start code), steps short, steps past, and not moving at all', () => {
  expect(last(play(1, LEVELS[0].startCode).msgs).key).toBe('reachAway');
  expect(last(play(3, LEVELS[2].startCode).msgs)).toMatchObject({ key: 'reachAhead', params: { n: 4 } });
  expect(text(last(play(3, LEVELS[2].startCode).msgs))).toContain('4');
  expect(last(play(1, 'bot.move("forward", 2)\n').msgs)).toMatchObject({ key: 'passedBy', params: { n: 1 } });
  expect(last(play(3, 'bot.say("6")\n').msgs).key).toBe('notMoved');
});

test('reach off a straight line says the flag is still far and on which side', () => {
  expect(last(play(2, 'bot.move("forward")\n').msgs)).toMatchObject({ key: 'reachFar', params: { dir: S.ui.dirs.right } });
});

test('a level with random variants never tells a distance the run did not show (L8 if instead of while)', () => {
  const m = last(play(8, 'if bot.look() != "brick":\n    bot.move()\n').msgs);
  expect(m).toMatchObject({ key: 'reachFar', params: { dir: S.ui.dirs.ahead } });
});

test('water ahead with the flag to the side names the side and the turn (L2)', () => {
  const { msgs } = play(2, 'bot.move("forward")\nbot.move("forward")\nbot.move("forward")\nbot.move("forward")\n');
  expect(msgs[0]).toEqual({ key: 'waterTurn', params: { dir: S.ui.dirs.right, side: 'right' }, line: 3 });
  expect(text(msgs[0])).toContain('bot.turn("right")');
});

test('a two-high block where dig is unlocked says to dig it (L4 no dig)', () => {
  const { msgs } = play(4, 'bot.move("forward", 2)\nbot.place("plank", "down")\nbot.move("forward", 2)\nbot.move("forward", 2)\n');
  expect(msgs[0]).toMatchObject({ key: 'wallDig', line: 4 });
  expect(text(msgs[0])).toContain('bot.dig()');
});

test('the robot\'s own block in the way: says so, and to add "down" when it was meant to fill water (L5, L10)', () => {
  const l5 = play(5, 'for i in range(6):\n    bot.place("plank")\n    bot.move()\nbot.move()\n').msgs;
  expect(l5[0]).toEqual({ key: 'wallPlacedDown', params: { block: 'plank' }, line: 3 });
  expect(text(l5[0])).toContain('bot.place("plank", "down")');
  const l10 = play(10, 'colors = ["red", "orange", "yellow", "green", "blue"]\nfor c in colors:\n    bot.place(c)\n    bot.move("forward")\n').msgs;
  expect(l10[0]).toMatchObject({ key: 'wallPlaced', line: 4 });
});

test('ore in the way on a look level mentions look and dig (L7, L9)', () => {
  expect(play(7, 'for i in range(8):\n    bot.move()\n').msgs[0]).toMatchObject({ key: 'wallOre', line: 2 });
  const l9 = play(9, 'n = 0\nfor i in range(8):\n    if bot.look() != "ore":\n        bot.dig()\n        n = n + 1\n    bot.move()\nbot.say(n)\n', 1).msgs;
  expect(l9[0]).toMatchObject({ key: 'wallOre', line: 6 });
  expect(text(l9[0])).toContain('bot.look()');
  expect(l9).toHaveLength(1); // every step it tried failed, so no "make it move" on top

});

test('placing on the same spot again says to move on first (L5 move dedented, L10 no move)', () => {
  expect(play(5, 'for i in range(6):\n    bot.place("plank", "down")\nbot.move()\n').msgs[0]).toMatchObject({ key: 'placeAgain', line: 2 });
  expect(play(10, 'colors = ["red", "orange", "yellow", "green", "blue"]\nfor c in colors:\n    bot.place(c)\n').msgs[0]).toMatchObject({ key: 'placeAgain', line: 3 });
});

test('blocks: the empty colours (L10 start), a wrong colour (L10 swapped), a missing pillar top (L11)', () => {
  expect(last(play(10, LEVELS[9].startCode).msgs)).toMatchObject({ key: 'blocksEmpty', params: { n: 3, names: 'yellow, green, blue' } });
  const swapped = play(10, 'colors = ["red", "orange", "green", "yellow", "blue"]\nfor c in colors:\n    bot.place(c)\n    bot.move("back")\n').msgs;
  expect(last(swapped)).toMatchObject({ key: 'blockWrong', params: { i: 3, want: 'yellow', got: 'green' } });
  const oneHigh = play(11, 'def pillar():\n    bot.turn("right")\n    bot.place("stone")\n    bot.turn("left")\n\npillar()\nbot.move("forward", 3)\npillar()\nbot.turn("left")\nbot.move("forward", 2)\npillar()\n').msgs;
  expect(last(oneHigh)).toMatchObject({ key: 'pillarTop', params: { block: 'stone' } });
  expect(text(last(oneHigh))).toContain('bot.place("stone", "up")');
});

test('say: what the robot said against the ore it dug, nothing said, print instead of say (L9)', () => {
  expect(last(play(9, LEVELS[8].startCode).msgs)).toMatchObject({ key: 'sayWrong', params: { said: '0', n: 3 } });
  const dug = 'n = 0\nfor i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n        n = n + 1\n    bot.move()\n';
  expect(last(play(9, dug + 'print(n)\n').msgs).key).toBe('sayPrint');
  expect(last(play(9, dug).msgs).key).toBe('sayNothing');
});

test('while: false from the start, climbing over the wall, a loop that never moves (L8)', () => {
  expect(last(play(8, LEVELS[7].startCode).msgs).key).toBe('whileFalse');
  expect(last(play(8, 'for i in range(8):\n    bot.move()\n').msgs).key).toBe('overWall');
  const over = play(8, 'while bot.look() != "stone":\n    bot.move()\n');
  expect(over.r.error?.type).toBe('TooManyActions');
  expect(over.msgs.map((m) => m.key)).toContain('overWall');
  const still = play(8, 'while bot.look() != "brick":\n    bot.look()\n');
  expect(still.r.error?.type).toBe('TooManyActions');
  expect(still.msgs[0].key).toBe('loopNoMove');
});

test('a function made but never called, and one named without brackets (L11)', () => {
  expect(play(11, L11_DEF).msgs[0]).toEqual({ key: 'neverCalled', params: { name: 'pillar' }, line: 1 });
  expect(play(11, L11_DEF + '\npillar\n').msgs[0]).toEqual({ key: 'callParens', params: { name: 'pillar' }, line: 7 });
});

test('a bot command written without brackets is pointed out on its line (L4, L8)', () => {
  expect(play(4, 'bot.move("forward", 2)\nbot.place("plank", "down")\nbot.move("forward", 2)\nbot.dig\nbot.move("forward", 2)\n').msgs[0]).toEqual({ key: 'botParens', params: { name: 'dig' }, line: 4 });
  const l8 = play(8, 'while bot.look != "brick":\n    bot.move()\n');
  expect(l8.r.error?.type).toBe('TooManyActions');
  expect(l8.msgs[0]).toEqual({ key: 'botParens', params: { name: 'look' }, line: 1 });
  expect(text(l8.msgs[0])).toContain('bot.look()');
});

test('a success with failed actions lists each one with its line (L4 extra dig, L4 plank twice)', () => {
  const dig = play(4, L4_REF.replace('bot.dig()\n', 'bot.dig()\nbot.dig()\n'));
  expect(dig.r.success).toBe(true);
  expect(dig.msgs).toEqual([{ key: 'digEmpty', params: {}, line: 5 }]);
  const twice = play(4, L4_REF.replace('"down")\n', '"down")\nbot.place("plank", "down")\n'));
  expect(twice.r.success).toBe(true);
  expect(twice.msgs).toEqual([{ key: 'placeAgain', params: {}, line: 3 }]);
  expect(play(4, L4_REF).msgs).toEqual([]);
});

test('the first message of each run fits the speech bubble in every language', () => {
  const runs: [number, string, number?][] = [
    [1, LEVELS[0].startCode], [2, 'bot.move("forward", 4)\n'], [4, L4_STONE], [5, 'for i in range(6):\n    bot.place("plank")\n    bot.move()\nbot.move()\n'],
    [7, 'for i in range(8):\n    bot.move()\n'], [8, LEVELS[7].startCode], [8, 'while bot.look() != "brick":\n    bot.look()\n'], [8, 'for i in range(8):\n    bot.move()\n'],
    [9, LEVELS[8].startCode], [9, 'n = 0\nfor i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n        n = n + 1\n    bot.move()\nprint(n)\n'],
    [10, 'colors = ["red", "orange", "green", "yellow", "blue"]\nfor c in colors:\n    bot.place(c)\n    bot.move("back")\n'], [11, L11_DEF], [12, LEVELS[11].startCode],
  ];
  for (const lang of Object.keys(LANGS) as Lang[]) {
    setLang(lang);
    for (const [id, code, v] of runs) {
      const { msgs } = play(id, code, v);
      expect(msgs.length, `${lang} L${id} ${code}`).toBeGreaterThan(0);
      expect([...text(msgs[0])].length, `${lang} L${id}: ${text(msgs[0])}`).toBeLessThanOrEqual(120);
    }
  }
});
