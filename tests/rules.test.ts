import { expect, test } from 'bun:test';
import { Block } from '../src/shared/blocks';
import { World } from '../src/shared/world';
import { applyVariant, countLines, dig, isGoalMet, look, place, starsFor, stepForward, targetCell, turn } from '../src/shared/rules';
import type { BotState, Inventory, Level, RunEvent } from '../src/shared/types';
import { fixtureLevel } from './fixtures';
import { LEVELS } from '../src/levels';

function floor(): World {
  const w = new World({ x: 5, y: 4, z: 5 });
  w.fill({ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 4 }, Block.Grass);
  return w;
}
const north = (x = 2, y = 1, z = 2): BotState => ({ pos: { x, y, z }, facing: 0 });

test('flat forward moves one cell north and back moves south', () => {
  const w = floor();
  expect(stepForward(w, north(), 'forward')).toEqual({ ok: true, to: { x: 2, y: 1, z: 1 } });
  expect(stepForward(w, north(), 'back')).toEqual({ ok: true, to: { x: 2, y: 1, z: 3 } });
});

test('one-block step is climbed', () => {
  const w = floor();
  w.set(2, 1, 1, Block.Stone);
  expect(stepForward(w, north(), 'forward')).toEqual({ ok: true, to: { x: 2, y: 2, z: 1 } });
});

test('two-block wall blocks', () => {
  const w = floor();
  w.set(2, 1, 1, Block.Stone);
  w.set(2, 2, 1, Block.Stone);
  expect(stepForward(w, north(), 'forward')).toEqual({ ok: false, reason: 'wall' });
});

test('a hole is a hole and water is water', () => {
  const w = floor();
  w.set(2, 0, 1, Block.Air);
  expect(stepForward(w, north(), 'forward')).toEqual({ ok: false, reason: 'hole' });
  w.set(2, 0, 1, Block.Water);
  expect(stepForward(w, north(), 'forward')).toEqual({ ok: false, reason: 'water' });
});

test('one-block drop is stepped down', () => {
  const w = floor();
  w.set(2, 1, 2, Block.Stone);
  expect(stepForward(w, north(2, 2, 2), 'forward')).toEqual({ ok: true, to: { x: 2, y: 1, z: 1 } });
});

test('leaving the map is an edge', () => {
  const w = floor();
  expect(stepForward(w, { pos: { x: 0, y: 1, z: 2 }, facing: 3 }, 'forward')).toEqual({ ok: false, reason: 'edge' });
});

test('turn right/left wraps around', () => {
  expect(turn(0, 'right')).toBe(1);
  expect(turn(0, 'left')).toBe(3);
  expect(turn(3, 'right')).toBe(0);
});

test('world: out of bounds reads Air and fill is inclusive', () => {
  const w = new World({ x: 3, y: 3, z: 3 });
  expect(w.get(-1, 0, 0)).toBe(Block.Air);
  expect(w.get(0, 5, 0)).toBe(Block.Air);
  w.fill({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 2 }, Block.Stone);
  expect(w.get(2, 0, 2)).toBe(Block.Stone);
  expect(w.get(1, 1, 1)).toBe(Block.Air);
  const c = w.clone();
  c.set(0, 0, 0, Block.Air);
  expect(w.get(0, 0, 0)).toBe(Block.Stone);
});

test('target cell is in front, one up, or one down', () => {
  expect(targetCell(north(), 'forward')).toEqual({ x: 2, y: 1, z: 1 });
  expect(targetCell(north(), 'up')).toEqual({ x: 2, y: 2, z: 1 });
  expect(targetCell(north(), 'down')).toEqual({ x: 2, y: 0, z: 1 });
});

test('place fills water and uses one block', () => {
  const w = floor();
  w.set(2, 0, 1, Block.Water);
  const inv: Inventory = { plank: 1 };
  expect(place(w, north(), inv, 'plank', 'down')).toEqual({ ok: true, at: { x: 2, y: 0, z: 1 } });
  expect(w.get(2, 0, 1)).toBe(Block.Plank);
  expect(inv.plank).toBe(0);
});

test('place on a solid cell is full and costs nothing', () => {
  const w = floor();
  const inv: Inventory = { plank: 1 };
  expect(place(w, north(), inv, 'plank', 'down')).toEqual({ ok: false, at: { x: 2, y: 0, z: 1 }, reason: 'full' });
  expect(w.get(2, 0, 1)).toBe(Block.Grass);
  expect(inv.plank).toBe(1);
});

test('place with nothing in the inventory is none', () => {
  const w = floor();
  w.set(2, 0, 1, Block.Water);
  expect(place(w, north(), { plank: 0 }, 'plank', 'down')).toEqual({ ok: false, at: { x: 2, y: 0, z: 1 }, reason: 'none' });
  expect(place(w, north(), {}, 'plank', 'down')).toEqual({ ok: false, at: { x: 2, y: 0, z: 1 }, reason: 'none' });
  expect(w.get(2, 0, 1)).toBe(Block.Water);
});

test('place with an unknown block name is none and does not crash', () => {
  const w = floor();
  w.set(2, 0, 1, Block.Water);
  expect(place(w, north(), { dragon: 1 }, 'dragon', 'down')).toEqual({ ok: false, at: { x: 2, y: 0, z: 1 }, reason: 'none' });
});

test('infinite inventory is never used up', () => {
  const w = floor();
  w.set(2, 0, 1, Block.Water);
  const inv: Inventory = { plank: Infinity };
  expect(place(w, north(), inv, 'plank', 'down').ok).toBe(true);
  expect(inv.plank).toBe(Infinity);
});

test('place outside the map is edge', () => {
  const w = floor();
  expect(place(w, north(2, 1, 0), { plank: 1 }, 'plank', 'forward')).toEqual({ ok: false, at: { x: 2, y: 1, z: -1 }, reason: 'edge' });
  expect(place(w, north(2, 3, 2), { plank: 1 }, 'plank', 'up')).toEqual({ ok: false, at: { x: 2, y: 4, z: 1 }, reason: 'edge' });
});

test('dig takes the front block into the inventory', () => {
  const w = floor();
  w.set(2, 1, 1, Block.Ore);
  const inv: Inventory = {};
  expect(dig(w, north(), inv, 'forward')).toEqual({ ok: true, at: { x: 2, y: 1, z: 1 }, block: 'ore' });
  expect(w.get(2, 1, 1)).toBe(Block.Air);
  expect(inv.ore).toBe(1);
});

test('dig on air or water is empty', () => {
  const w = floor();
  expect(dig(w, north(), {}, 'forward')).toEqual({ ok: false, at: { x: 2, y: 1, z: 1 }, reason: 'empty' });
  w.set(2, 1, 1, Block.Water);
  expect(dig(w, north(), {}, 'forward')).toEqual({ ok: false, at: { x: 2, y: 1, z: 1 }, reason: 'empty' });
  expect(w.get(2, 1, 1)).toBe(Block.Water);
});

test('goal cannot be dug', () => {
  const w = floor();
  w.set(2, 1, 1, Block.Goal);
  expect(dig(w, north(), {}, 'forward')).toEqual({ ok: false, at: { x: 2, y: 1, z: 1 }, reason: 'hard' });
  expect(w.get(2, 1, 1)).toBe(Block.Goal);
});

test('dig outside the map is edge', () => {
  expect(dig(floor(), north(2, 1, 0), {}, 'forward')).toEqual({ ok: false, at: { x: 2, y: 1, z: -1 }, reason: 'edge' });
});

test('look names the block, air outside the map', () => {
  const w = floor();
  expect(look(w, north(), 'forward')).toBe('air');
  expect(look(w, north(), 'down')).toBe('grass');
  expect(look(w, north(2, 1, 0), 'forward')).toBe('air');
});

const lv = (goal: Level['goal']): Level => ({ ...fixtureLevel(), goal });
const at = { x: 2, y: 1, z: 2 };

test('isGoalMet: reach, blocks and say each decide alone, and all must hold together', () => {
  const w = floor();
  w.set(1, 1, 1, Block.Stone);
  const here = north(), away = north(0, 1, 0);
  expect(isGoalMet(lv({ reach: at }), here, w, null)).toBe(true);
  expect(isGoalMet(lv({ reach: at }), away, w, null)).toBe(false);
  const blocks = [{ at: { x: 1, y: 1, z: 1 }, block: Block.Stone }];
  expect(isGoalMet(lv({ blocks }), away, w, null)).toBe(true);
  expect(isGoalMet(lv({ blocks: [{ at: { x: 1, y: 1, z: 1 }, block: Block.Brick }] }), away, w, null)).toBe(false);
  expect(isGoalMet(lv({ say: '3' }), away, w, '3')).toBe(true);
  expect(isGoalMet(lv({ say: '3' }), away, w, '4')).toBe(false);
  expect(isGoalMet(lv({ say: '3' }), away, w, null)).toBe(false);
  const all = { reach: at, blocks, say: '3' };
  expect(isGoalMet(lv(all), here, w, '3')).toBe(true);
  expect(isGoalMet(lv(all), away, w, '3')).toBe(false);
  expect(isGoalMet(lv(all), here, w, '2')).toBe(false);
  expect(isGoalMet(lv({ ...all, blocks: [{ at: { x: 1, y: 1, z: 1 }, block: Block.Brick }] }), here, w, '3')).toBe(false);
});

test('isGoalMet: a level with no conditions is never met', () => {
  expect(isGoalMet(lv({}), north(), floor(), '')).toBe(false);
});

test('applyVariant returns a new level and never mutates the original', () => {
  const base: Level = {
    ...fixtureLevel(),
    goal: { reach: at, say: 'a' },
    variants: [{ fills: [{ from: at, to: at, block: Block.Stone }], goal: { say: 'b' } }],
  };
  const fillCount = base.fills.length;
  const v = applyVariant(base, 0);
  expect(v).not.toBe(base);
  expect(v.fills.length).toBe(fillCount + 1);
  expect(v.goal).toEqual({ reach: at, say: 'b' });
  expect(base.fills.length).toBe(fillCount);
  expect(base.goal).toEqual({ reach: at, say: 'a' });
  v.goal.say = 'c';
  v.fills.pop();
  expect(base.goal.say).toBe('a');
  expect(base.fills.length).toBe(fillCount);
  expect(applyVariant(fixtureLevel(), 0).goal).toEqual(fixtureLevel().goal);
});

test('countLines skips blank and comment lines but counts code with a trailing comment', () => {
  expect(countLines('# a\n\nbot.move()\n  # b\nbot.turn("left")')).toBe(2);
  expect(countLines('bot.move()  # go\n')).toBe(1);
  expect(countLines('')).toBe(0);
});

test('countLines counts statements: each ; outside strings and comments adds one', () => {
  expect(countLines('bot.move(); bot.move(); bot.turn("left")')).toBe(3);
  expect(countLines('bot.move();\n')).toBe(1); // a trailing ; adds nothing
  expect(countLines('bot.say("a;b")\nbot.say(\'c; d\'); bot.move()')).toBe(3);
  expect(countLines('bot.say("# not a comment"); bot.move()  # a; b')).toBe(2);
  expect(countLines('bot.say("say \\"hi;\\"")')).toBe(1);
});

test('starsFor: 3 up to the first limit, 2 up to the second, else 1', () => {
  const l: Level = { ...fixtureLevel(), stars: [5, 7] };
  const code = (n: number) => 'bot.move()\n'.repeat(n);
  expect([4, 5, 6, 7, 8].map((n) => starsFor(l, code(n)))).toEqual([3, 3, 2, 2, 1]);
});

test('starsFor: a failed move, place or dig caps the stars at 2', () => {
  const l: Level = { ...fixtureLevel(), stars: [5, 7] };
  const at = { x: 0, y: 0, z: 0 };
  const ok: RunEvent[] = [{ kind: 'move', line: 1, from: at, to: at, ok: true }, { kind: 'look', line: 2, at, block: 'air' }];
  expect(starsFor(l, 'bot.move()\n', ok)).toBe(3);
  for (const bad of [
    { kind: 'move', line: 1, from: at, to: at, ok: false, reason: 'wall' },
    { kind: 'place', line: 1, at, block: 'plank', ok: false, reason: 'full' },
    { kind: 'dig', line: 1, at, block: 'air', ok: false, reason: 'empty' },
  ] as RunEvent[]) {
    expect(starsFor(l, 'bot.move()\n', [...ok, bad])).toBe(2);
    expect(starsFor(l, 'bot.move()\n'.repeat(8), [bad])).toBe(1);
  }
});

for (const level of LEVELS)
  test(`level ${level.id}: the reference earns 3 stars`, () => expect(starsFor(level, level.reference)).toBe(3));

test('a say goal ignores spaces around the word', () => {
  const level = { ...fixtureLevel(), goal: { say: '4' } };
  const bot = north();
  const w = new World({ x: 9, y: 4, z: 9 });
  expect(isGoalMet(level, bot, w, ' 4 ')).toBe(true);
  expect(isGoalMet(level, bot, w, '4')).toBe(true);
  expect(isGoalMet(level, bot, w, '5')).toBe(false);
  expect(isGoalMet(level, bot, w, null)).toBe(false);
});
