import { afterEach, beforeAll, expect, test } from 'bun:test';
import { LEVELS } from '../src/levels';
import { atLine, explain, text, type Msg } from '../src/play/feedback';
import { suggest } from '../src/python/errors';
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
const err = (id: number, code: string) => {
  const e = play(id, code).r.error;
  if (!e) throw new Error('expected an error for: ' + code);
  return e;
};

const L4_REF = LEVELS[3].reference;
const L4_STONE = L4_REF.replace('"plank"', '"stone"');
const L11_DEF = 'def pillar():\n    bot.turn("right")\n    bot.place("stone")\n    bot.place("stone", "up")\n    bot.turn("left")\n';
const L12_DEF = 'def bridge(block, n):\n    for i in range(n):\n        bot.place(block, "down")\n        bot.move()\n\n';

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

test('reach off a straight line says how many steps forward and to which side, from where the robot faces (L2, L6)', () => {
  const l2 = last(play(2, 'bot.move("forward")\n').msgs);
  expect(l2).toMatchObject({ key: 'reachLeft', params: { ahead: 1, right: 2 } });
  expect(text(l2)).toBe('깃발까지 앞으로 1칸, 오른쪽으로 2칸 남았어요.');
  // One step from the flag, beside the robot: "right next to it", not "still far".
  const l6 = play(6, 'for i in range(2):\n    bot.move()\n    bot.turn("right")\n    bot.move()\n    bot.turn("left")\nbot.move()\n').msgs;
  expect(l6).toEqual([{ key: 'reachNext', params: { side: 'right' }, line: null }]);
  expect(text(l6[0])).toBe('깃발이 로봇 바로 오른쪽 옆이에요.');
});

test('a level with random variants never tells a distance the run did not show (L8 if instead of while)', () => {
  const m = last(play(8, 'if bot.look() != "brick":\n    bot.move()\n').msgs);
  expect(m).toMatchObject({ key: 'reachDir', params: { side: 'ahead' } });
});

test('a run says where the flag is once: a failed step that names its side drops the end-position one (L6)', () => {
  const { msgs } = play(6, 'for i in range(3):\n    bot.move()\n    bot.turn("right")\n');
  expect(msgs).toEqual([{ key: 'waterTurn', params: { dir: S.ui.dirs.left, side: 'left' }, line: 2 }]);
});

test('a step backwards into water or a hole says what is behind, not ahead (L3, L7)', () => {
  expect(play(3, 'bot.move("back")\n').msgs[0]).toEqual({ key: 'waterBack', params: {}, line: 1 });
  expect(text(play(3, 'bot.move("back")\n').msgs[0])).toContain('뒤는 물이에요');
  expect(play(7, 'bot.turn("right")\nbot.turn("right")\nbot.move("back")\n', 1).msgs[0]).toEqual({ key: 'holeBack', params: {}, line: 3 });
});

test('a command that fails on every pass as the extra last line of a loop says it is inside the loop (L5), not on the L7 start code', () => {
  const extra = 'for i in range(6):\n    bot.place("plank", "down")\n    bot.move()\n    bot.move()\n';
  const won = play(5, extra);
  expect(won.r.success).toBe(true);
  expect(won.msgs[0]).toEqual({ key: 'loopRepeat', params: { cmd: 'bot.move()' }, line: 4 });
  expect(text(won.msgs[0])).toBe('bot.move() 줄이 반복 안에 있어서 여러 번 실행됐어요. 반복이 끝난 뒤 한 번만 하려면 줄 앞 빈칸을 지워요.');
  expect(won.msgs.slice(1).map((m) => m.key)).toEqual(Array(5).fill('waterPlace')); // the console shows these as one line (×5)
  expect(play(5, extra.replace('6', '5')).msgs[0]).toMatchObject({ key: 'loopRepeat', line: 4 }); // a failed run too
  for (const v of [0, 1, 2]) expect(play(7, LEVELS[6].startCode, v).msgs.map((m) => m.key)).not.toContain('loopRepeat');
  // A loop that turns between its moves (a zigzag) needs both: its last move failing twice is no extra line.
  const zigzag = play(6, 'for i in range(4):\n    bot.move()\n    bot.turn("right")\n    bot.move()\n');
  expect(zigzag.r.events.filter((e) => e.kind === 'move' && !e.ok && e.line === 4).length).toBeGreaterThanOrEqual(2);
  expect(zigzag.msgs.map((m) => m.key)).not.toContain('loopRepeat');
});

test('a def named like a bot command is not called by that command (L11)', () => {
  expect(play(11, 'def move():\n    bot.move()\n').msgs[0]).toEqual({ key: 'neverCalled', params: { name: 'move' }, line: 1 });
});

test('blocks placed off the see-through spots are counted, and level 11 counts pillars', () => {
  const walkedOff = play(11, `${L11_DEF}\npillar()\nbot.move("forward", 3)\npillar()\nbot.move("forward", 3)\npillar()\n`).msgs;
  // The third pillar went up 3 cells past the bend: back 2 and 3 to the left of where the robot stood and faced (D1).
  expect(walkedOff).toEqual([{ key: 'offBy', params: { line: 11, ahead: -2, right: -3 }, line: null }, { key: 'pillarsEmpty', params: { n: 2, p: 1, names: 'stone' }, line: null }]);
  expect(text(walkedOff[1])).toBe('아직 빈 자리가 2칸(기둥 1개) 있어요: stone');
  expect(last(play(10, LEVELS[9].startCode).msgs)).toMatchObject({ key: 'blocksEmpty' }); // a wall, not pillars
  expect(play(10, LEVELS[9].startCode).msgs.map((m) => m.key)).not.toContain('offSpot');
  // Level 7's planks fill holes, off its one see-through spot: while the flag is what is missing, they are not off-spot blocks.
  const l7 = play(7, 'for i in range(3):\n    if bot.look() == "ore":\n        bot.dig()\n    else:\n        bot.place("plank", "down")\n    bot.move()\n');
  expect(l7.r.events.some((e) => e.kind === 'place' && e.ok)).toBe(true);
  expect(l7.msgs.map((m) => m.key)).not.toContain('offSpot');
});

test('an off-spot block says how far its spot is from where the robot stood, as the robot faced at that top-level line (D1)', () => {
  // The phone student's level 11 runs (run2p diary, shots 132, 142, 151, 155): one move too short, then two.
  const l11 = (rest: string) => play(11, `${L11_DEF}\npillar()\n${rest}`).msgs;
  const short1 = l11('bot.move("forward", 2)\npillar()\n');
  expect(short1[0]).toEqual({ key: 'offBy', params: { line: 9, ahead: 1, right: 0 }, line: null });
  expect(text(short1[0])).toBe('9번째 줄에서 놓은 블록은 자리 밖이에요. 그 자리에서 앞으로 1칸 더 가야 반투명한 자리예요.');
  expect(text(last(short1))).toBe('아직 빈 자리가 4칸(기둥 2개) 있어요: stone'); // the pillar count stays
  expect(text(l11('bot.move("forward", 1)\npillar()\n')[0])).toBe('9번째 줄에서 놓은 블록은 자리 밖이에요. 그 자리에서 앞으로 2칸 더 가야 반투명한 자리예요.');
  expect(l11('bot.move("forward", 2)\npillar()\nbot.turn("left")\nbot.move("forward", 2)\npillar()\n')[0]).toMatchObject({ key: 'offBy', params: { line: 9, ahead: 1, right: 0 } });
  expect(l11('bot.move("forward", 3)\npillar()\n').map((m) => m.key)).toEqual(['pillarsEmpty']); // two pillars right: no off-spot
  expect(l11('bot.move("forward", 4)\npillar()\n')[0]).toMatchObject({ key: 'offBy', params: { ahead: -1, right: 0 } });
  // After the bend: pillar() turns right before it places, yet the steps are along the path the robot faced at the call.
  const bend = l11('bot.move("forward", 3)\npillar()\nbot.turn("left")\nbot.move("forward", 1)\npillar()\n');
  expect(bend[0]).toMatchObject({ key: 'offBy', params: { line: 12, ahead: 1, right: 0 } });
  // Placed by top-level code (level 12, the turn forgotten): both directions; and every language says it.
  const l12 = play(12, L12_DEF + 'bridge("red", 3)\nbridge("blue", 2)\n').msgs;
  expect(l12[0]).toEqual({ key: 'offBy', params: { line: 7, ahead: -1, right: 1 }, line: null });
  expect(text(l12[0])).toBe('7번째 줄에서 놓은 블록은 자리 밖이에요. 그 자리에서 뒤로 1칸, 오른쪽으로 1칸 더 가야 반투명한 자리예요.');
  setLang('en');
  expect(text(l12[0])).toBe('The block from line 7 missed its spot. From the robot to the spot: 1 step back, 1 step right.');
});

test('a failure inside a function also names the top-level line that called it (D2c)', () => {
  const code = L11_DEF.replace('bot.place("stone", "up")', 'bot.place("stone")') + '\npillar()\n';
  const { r, msgs } = play(11, code);
  expect(r.events.find((e) => e.kind === 'place' && !e.ok)).toMatchObject({ line: 4, top: 7 });
  const again = msgs.find((m) => m.key === 'placeAgain')!;
  expect(again).toEqual({ key: 'placeAgain', params: {}, line: 4, top: 7 });
  expect(atLine(code, again.line, again.top, text(again))).toBe('4번째 줄 (부른 곳: 7번째 줄 pillar()): 같은 자리에 또 놓으려 했어요. 먼저 bot.move()로 다음 칸에 가요.');
  expect(atLine(code, 3, undefined, 'x')).toBe('3번째 줄: x');
  // A Python error inside the function: the error's own line stays, top is the call.
  const e = err(11, L11_DEF.replace('"up"', '"upp"') + '\npillar()\n');
  expect([e.line, e.top]).toEqual([4, 7]);
  expect(err(11, 'bot.place("stone", "upp")\n').top).toBeUndefined();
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

test('a quoted parameter name says to drop the quotes, without a block-name guess (L12)', () => {
  const e = err(12, L12_DEF.replace('place(block', 'place("block"') + 'bridge("red", 3)\n');
  expect(e.ko).toContain('bot.place(block, "down")');
  expect(e.ko).not.toContain('brick');
  expect(e.line).toBe(3);
});

test('a function given the wrong number of values names both counts and marks the call (L12, L11)', () => {
  const e = err(12, L12_DEF + 'bridge("blue")\n');
  expect(e.ko).toContain('def bridge(block, n)');
  expect(e.ko).toContain('1');
  expect(e.ko).toContain('2');
  expect(e.line).toBe(6);
  const p = err(11, L11_DEF + '\npillar(3)\n');
  expect(p.ko).toContain('pillar()');
  expect(p.line).toBe(7);
});

test('values swapped in a function call point at their order and at the call line (L12)', () => {
  const e = err(12, L12_DEF + 'bridge(3, "red")\n');
  expect(e.ko).toContain('def bridge(block, n)');
  expect(e.ko).not.toBe(S.err.TypeError);
  expect(e.line).toBe(6);
});

test('a missing colon and a missing indent after a colon get their own messages', () => {
  for (const [code, line] of [['for i in range(6)\n    bot.move()\n', 1], ['x = 1\nwhile x < 3\n    x = x + 1\n', 2], ['def f()\n    pass\n', 1], ['if True:\n    bot.move()\nelse\n    bot.move()\n', 3]] as const) {
    const e = err(3, code);
    expect(e.ko).toBe(S.err.colon);
    expect(e.line).toBe(line);
  }
  for (const [code, line] of [['if True:\nbot.move()', 1], ['for i in range(2):\n    if i == 0:\n        bot.move()\n    else:\n    bot.move()\n', 4]] as const) {
    expect(err(3, code).ko).toBe(S.err.noBody(line));
    expect(err(3, code).line).toBe(line);
  }
  expect(err(3, 'bot.move(').ko).toBe(S.err.unclosed(1, ')'));
});

test('steps written with a decimal point', () => {
  const e = err(3, 'bot.move("forward", 6.5)\n');
  expect(e.ko).toBe(S.err.stepsFloat(6));
  expect(err(3, 'bot.move("forward", 6.0)\n').ko).toBe(S.err.stepsFloat(6));
});

test('a locked command lists the commands this level allows (L1)', () => {
  expect(err(1, 'bot.turn("right")\n').ko).toBe(S.err.locked('turn', 'bot.move'));
  expect(err(3, 'bot.dig()\n').ko).toContain('bot.move, bot.turn, bot.say');
});

test('a whole list given to bot.place says to take the names one at a time (L10)', () => {
  expect(err(10, 'colors = ["red", "orange", "yellow", "green", "blue"]\nbot.place(colors)\n').ko).toBe(S.err.blockList('colors'));
});

test('swapped letters count as one edit, so fowrad still suggests forward', () => {
  expect(suggest('fowrad', ['forward', 'back'])).toBe('forward');
  expect(err(1, 'bot.move("fowrad")\n').ko).toContain("'forward'");
  expect(suggest('zzz', ['forward', 'back'])).toBeNull();
});

test('the first message of each run fits the speech bubble in every language', () => {
  const runs: [number, string, number?][] = [
    [1, LEVELS[0].startCode], [2, 'bot.move("forward", 4)\n'], [4, L4_STONE], [5, 'for i in range(6):\n    bot.place("plank")\n    bot.move()\nbot.move()\n'],
    [7, 'for i in range(8):\n    bot.move()\n'], [8, LEVELS[7].startCode], [8, 'while bot.look() != "brick":\n    bot.look()\n'], [8, 'for i in range(8):\n    bot.move()\n'],
    [9, LEVELS[8].startCode], [9, 'n = 0\nfor i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n        n = n + 1\n    bot.move()\nprint(n)\n'],
    [10, 'colors = ["red", "orange", "green", "yellow", "blue"]\nfor c in colors:\n    bot.place(c)\n    bot.move("back")\n'], [11, L11_DEF], [12, LEVELS[11].startCode],
    [11, `${L11_DEF}\npillar()\nbot.move("forward", 3)\npillar()\nbot.move("forward", 3)\npillar()\n`], [12, L12_DEF + 'bridge("red", 3)\nbridge("blue", 2)\n'],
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
