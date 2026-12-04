import { beforeAll, expect, test } from 'bun:test';
import { MAX_EVENTS } from '../src/python/runner';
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
