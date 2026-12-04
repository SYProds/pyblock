import { beforeAll, expect, test } from 'bun:test';
import { MAX_EVENTS } from '../src/python/runner';
import { Block } from '../src/shared/blocks';
import type { RunResult } from '../src/shared/types';
import { fixtureLevel, getRunner } from './fixtures';

let run: (code: string, level?: ReturnType<typeof fixtureLevel>) => RunResult;
beforeAll(async () => {
  const r = await getRunner();
  run = (code, level = fixtureLevel()) => r.run(level, code);
});

const lines = (r: RunResult, kind: string) => r.events.filter((e) => e.kind === kind).map((e) => e.line);

test('move records one event per cell with its line and returns cells moved', () => {
  const r = run('a = bot.move("forward", 3)\nprint(a)');
  expect(r.error).toBeNull();
  expect(lines(r, 'move')).toEqual([1, 1, 1]);
  expect(r.events.filter((e) => e.kind === 'move').every((e) => e.kind === 'move' && e.ok)).toBe(true);
  expect(r.events.at(-1)).toEqual({ kind: 'print', line: 2, text: '3' });
  expect(r.success).toBe(true);
  expect(r.final.pos).toEqual({ x: 4, y: 1, z: 5 });
});

test('line numbers inside for, while and def bodies', () => {
  expect(lines(run('for i in range(2):\n    bot.move()'), 'move')).toEqual([2, 2]);
  const w = run('n = 0\nwhile n < 2:\n    n += 1\n    bot.turn("right")');
  expect(lines(w, 'turn')).toEqual([4, 4]);
  expect(w.events.map((e) => (e.kind === 'turn' ? e.facing : -1))).toEqual([1, 2]);
  expect(lines(run('def go():\n    bot.move()\n\ngo()'), 'move')).toEqual([2]);
});

test('an event inside a function also has the top-level line that called it, through loops and nested calls (D2c)', () => {
  const r = run('def step():\n    bot.move()\n\ndef two():\n    step()\n    bot.turn("left")\n\nfor i in range(2):\n    two()\nbot.move()\nprint(1)');
  expect(r.events.map((e) => [e.kind, e.line, e.top])).toEqual([
    ['move', 2, 9], ['turn', 6, 9], ['move', 2, 9], ['turn', 6, 9], ['move', 10, undefined], ['print', 11, undefined],
  ]);
  expect(run('bot.move()').events[0]).not.toHaveProperty('top'); // top-level events are as before
  expect(lines(run('def go():\n    bot.move()\n\ngo()'), 'move')).toEqual([2]); // line tracing still works after
});

test('korean text in comments, say and print survives with correct lines', () => {
  const r = run('# 주석\nbot.say("안녕")\nprint("개수", 3)');
  expect(r.error).toBeNull();
  expect(r.events).toEqual([
    { kind: 'say', line: 2, text: '안녕' },
    { kind: 'print', line: 3, text: '개수 3' },
  ]);
});

test('blocked move records one failed event, returns 0 and keeps running', () => {
  const r = run('n = bot.move("forward", 3)\nprint(n)', fixtureLevel({ waterAt: { x: 4, z: 7 } }));
  expect(r.error).toBeNull();
  expect(r.events[0]).toMatchObject({ kind: 'move', ok: false, reason: 'water', line: 1 });
  expect(r.events[1]).toEqual({ kind: 'print', line: 2, text: '0' });
  expect(r.final.pos).toEqual({ x: 4, y: 1, z: 8 });
});

test('empty or comment-only code runs to no events, no error, no success', () => {
  for (const code of ['', '# 아무것도 안 함\n']) {
    const r = run(code);
    expect(r.events).toEqual([]);
    expect(r.error).toBeNull();
    expect(r.success).toBe(false);
  }
});

test('endless bot loop stops at the event cap with TooManyActions on its line', () => {
  const r = run('while True:\n    bot.turn("left")');
  expect(r.error?.type).toBe('TooManyActions');
  expect(r.error?.line).toBe(2);
  expect(r.events.length).toBe(MAX_EVENTS);
});

test('consecutive runs do not leak state', () => {
  run('bot.move("forward", 2)\nx = 5');
  const r = run('print(x)');
  expect(r.error?.type).toBe('NameError');
  expect(run('bot.move("forward", 3)').final.pos).toEqual({ x: 4, y: 1, z: 5 });
});

test('changes a kid makes to bot do not carry into the next run', () => {
  expect(run('bot.turn = "left"').error).toBeNull();
  expect(run('bot.turn("left")').error).toBeNull();
});

test('a bot call after a function call is recorded on its own line', () => {
  expect(lines(run('def f():\n    return 2\nbot.move("forward", f())'), 'move')).toEqual([3, 3]);
  expect(lines(run('def f():\n    x = 1\n    return x\nx = f(); bot.turn("left")'), 'turn')).toEqual([4]);
});

test('walking into water is told apart from walking off the map', () => {
  const water = run('bot.move("forward", 3)', fixtureLevel({ waterAt: { x: 4, z: 7 } }));
  expect(water.events[0]).toMatchObject({ ok: false, reason: 'water' });
  const edge = run('bot.turn("left")\nbot.turn("left")\nbot.move("forward", 3)');
  expect(edge.events.at(-1)).toMatchObject({ ok: false, reason: 'edge' });
});

const water = (inventory: Record<string, number> = { plank: 1 }) => fixtureLevel({ waterAt: { x: 4, z: 7 }, inventory });
const prints = (r: RunResult) => r.events.flatMap((e) => (e.kind === 'print' ? [e.text] : []));

test('place fills the water ahead, a second place has nothing to use, and the world ends changed', () => {
  const r = run('print(bot.place("plank", "down"))\nbot.move()\nprint(bot.place("plank"))', water());
  expect(r.error).toBeNull();
  expect(r.events[0]).toMatchObject({ kind: 'place', line: 1, at: { x: 4, y: 0, z: 7 }, block: 'plank', ok: true });
  expect(r.events[1]).toEqual({ kind: 'print', line: 1, text: 'True' });
  expect(r.events[2]).toMatchObject({ kind: 'move', ok: true });
  expect(r.events[3]).toMatchObject({ kind: 'place', ok: false, reason: 'none' });
  expect(r.events[4]).toEqual({ kind: 'print', line: 3, text: 'False' });
  expect(r.world.get(4, 0, 7)).toBe(Block.Plank);
});

test('each run starts from the level inventory, so runs do not use up each other\'s blocks', () => {
  const lv = water();
  for (let i = 0; i < 2; i++) expect(run('bot.place("plank", "down")', lv).events[0]).toMatchObject({ ok: true });
  expect(lv.inventory).toEqual({ plank: 1 });
});

test('look names the block in front, above or below', () => {
  const r = run('print(bot.look())\nprint(bot.look("down"))\nprint(bot.look("up"))', water());
  expect(prints(r)).toEqual(['air', 'water', 'air']);
  expect(r.events[0]).toMatchObject({ kind: 'look', line: 1, at: { x: 4, y: 1, z: 7 }, block: 'air' });
  expect(r.events.filter((e) => e.kind === 'look').length).toBe(3);
});

test('dig returns the block name or None and fills the inventory', () => {
  const r = run('print(bot.dig("down"))\nprint(bot.count("grass"))\nprint(bot.dig())\nprint(bot.count("plank"))');
  expect(r.error).toBeNull();
  expect(prints(r)).toEqual(['grass', '1', 'None', '0']);
  expect(r.events.find((e) => e.kind === 'dig')).toMatchObject({ ok: true, block: 'grass', at: { x: 4, y: 0, z: 7 } });
  expect(r.events.filter((e) => e.kind === 'dig')[1]).toMatchObject({ ok: false, reason: 'empty' });
  expect(r.world.get(4, 0, 7)).toBe(Block.Air);
});

test('count is an int, and unlimited blocks read as 999', () => {
  const r = run('print(bot.count("plank"), bot.count("ore"))\nprint(type(bot.count("plank")) is int)', fixtureLevel({ inventory: { plank: Infinity } }));
  expect(prints(r)).toEqual(['999 0', 'True']);
});

test('say is remembered as the last words', () => {
  expect(run('bot.say("a")\nbot.say("b")').said).toBe('b');
  expect(run('bot.move()').said).toBeNull();
});

test('look still counts toward the event cap', () => {
  const r = run('while True:\n    bot.look()');
  expect(r.error?.type).toBe('TooManyActions');
  expect(r.events.length).toBe(MAX_EVENTS);
});

test('the new commands are locked unless the level lists them', () => {
  for (const [code, name] of [['bot.place("plank")', 'place'], ['bot.dig()', 'dig'], ['bot.look()', 'look'], ['bot.count("plank")', 'count']]) {
    const e = run(code, fixtureLevel({ api: ['move'] })).error;
    expect(e?.type).toBe('BotArgError');
    expect(e?.ko).toContain(name);
  }
});

test('a dug block can be placed again, but water and goal cannot', () => {
  const lv = fixtureLevel({ waterAt: { x: 4, z: 7 } });
  lv.fills.push({ from: { x: 4, y: 1, z: 7 }, to: { x: 4, y: 1, z: 7 }, block: Block.Ore });
  const r = run('bot.dig()\nprint(bot.place("ore"))', lv);
  expect(r.error).toBeNull();
  expect(prints(r)).toEqual(['True']);
  expect(r.world.get(4, 1, 7)).toBe(Block.Ore);
  expect(run('bot.place("water")').error?.type).toBe('BotArgError');
  expect(run('bot.place("goal")').error?.type).toBe('BotArgError');
});

test('place and dig stop changing the world once the event cap is reached', () => {
  const r = run('while True:\n    bot.place("plank", "down")\n    bot.dig("down")', fixtureLevel({ waterAt: { x: 4, z: 7 }, inventory: { plank: Infinity } }));
  expect(r.error?.type).toBe('TooManyActions');
  expect(r.events.length).toBe(MAX_EVENTS);
  expect(r.world.get(4, 0, 7)).toBe(Block.Air); // the 2,000th event was a dig; the 2,001st place changed nothing
});

test('a kid catching the event cap cannot turn or speak without an event', () => {
  const t = run('try:\n    for i in range(2001):\n        bot.turn("left")\nexcept:\n    pass');
  expect(t.error).toBeNull();
  const last = t.events.at(-1)!;
  expect(last.kind === 'turn' && last.facing).toBe(t.final.facing);
  const code = 'try:\n    for i in range(2000):\n        bot.turn("left")\n    bot.say("hi")\nexcept:\n    pass';
  const s = run(code, { ...fixtureLevel(), goal: { say: 'hi' } });
  expect(s.events.some((e) => e.kind === 'say')).toBe(false);
  expect(s.said).toBeNull();
  expect(s.success).toBe(false);
});
