import { expect, test } from 'bun:test';
import { Replayer, replayed } from '../src/play/replayer';
import type { RunEvent } from '../src/shared/types';

const mv = (line: number): RunEvent => ({ kind: 'move', line, from: { x: 0, y: 1, z: 0 }, to: { x: 0, y: 1, z: -1 }, ok: true });

function make(stepMs = 300) {
  const log: string[] = [];
  const applied: [number, number][] = [];
  const r = new Replayer({
    apply: (ev, t) => applied.push([ev.line, t]),
    onLine: (n) => log.push(`line ${n}`),
    onSay: (t) => log.push(`say ${t}`),
    onPrint: (t) => log.push(`print ${t}`),
    stepMs,
  });
  return { r, log, applied };
}

test('plays every event over stepMs and highlights lines in order', async () => {
  const { r, log, applied } = make();
  const p = r.play([mv(1), mv(2), mv(3)]);
  r.update(300); r.update(300); r.update(300);
  expect(await p).toBe('done');
  expect(log).toEqual(['line 1', 'line 2', 'line 3', 'line null']);
  expect(applied.filter(([, t]) => t === 1).map(([l]) => l)).toEqual([1, 2, 3]);
});

test('partial updates report progress between 0 and 1', () => {
  const { r, applied } = make();
  r.play([mv(1)]);
  r.update(150);
  expect(applied.at(-1)).toEqual([1, 0.5]);
});

test('say and print fire their callbacks', async () => {
  const { r, log } = make();
  const p = r.play([{ kind: 'say', line: 1, text: '안녕' }, { kind: 'print', line: 2, text: '3' }]);
  for (let i = 0; i < 5; i++) r.update(300);
  expect(await p).toBe('done');
  expect(log).toContain('say 안녕');
  expect(log).toContain('print 3');
});

test('cancel stops playback and later updates apply nothing', async () => {
  const { r, applied } = make();
  const p = r.play([mv(1), mv(2), mv(3)]);
  r.update(300);
  r.cancel();
  expect(await p).toBe('cancelled');
  const n = applied.length;
  r.update(300); r.update(300);
  expect(applied.length).toBe(n);
});

test('playing again cancels the previous playback', async () => {
  const { r } = make();
  const first = r.play([mv(1), mv(2)]);
  const second = r.play([mv(5)]);
  expect(await first).toBe('cancelled');
  r.update(300);
  expect(await second).toBe('done');
});

test('an empty event list finishes immediately', async () => {
  const { r } = make();
  const p = r.play([]);
  r.update(16);
  expect(await p).toBe('done');
});

test('long programs replay faster so they finish in reasonable time', async () => {
  const { r } = make();
  const p = r.play(Array.from({ length: 400 }, (_, i) => mv(i + 1)));
  r.update(16_000);
  expect(await p).toBe('done');
});

test('a new speed applies mid-replay, keeping how far the current event has got', async () => {
  const { r, applied } = make();
  const p = r.play([mv(1), mv(2)]);
  r.update(150);
  r.setSpeed(150);
  r.update(1);
  expect(applied.at(-1)![1]).toBeCloseTo(76 / 150);
  r.update(74);
  expect(applied.filter(([, t]) => t === 1).map(([l]) => l)).toEqual([1]);
  r.update(150);
  expect(await p).toBe('done');
});

test('×2 also halves the sped-up step of a long program', async () => {
  const { r } = make(150);
  let done = false;
  r.play(Array.from({ length: 400 }, (_, i) => mv(i + 1))).then(() => (done = true));
  r.update(7_900);
  await Promise.resolve();
  expect(done).toBe(false);
  r.update(200);
  await Promise.resolve();
  expect(done).toBe(true);
});

test('a demo plays at half speed, but a long one still ends within about 7 s', async () => {
  const { r, applied } = make();
  r.play([mv(1), mv(2)], true);
  r.update(300);
  expect(applied.at(-1)).toEqual([1, 0.5]);
  const p = r.play(Array.from({ length: 23 }, (_, i) => mv(i + 1)), true);
  for (let i = 0; i < 71; i++) r.update(100);
  expect(await p).toBe('done');
});

test('a replay shows every event, the first 30 at the action cap, and the first 7 only when a function recursed without end', () => {
  const events = Array.from({ length: 40 }, (_, i) => mv(i + 1)), err = (type: string, raw: string) => ({ type, raw, line: 1, ko: '' });
  expect(replayed({ events, error: null })).toHaveLength(40);
  expect(replayed({ events, error: err('TooManyActions', '') })).toHaveLength(30);
  expect(replayed({ events, error: err('RuntimeError', 'RuntimeError: maximum recursion depth exceeded') })).toHaveLength(7);
  expect(replayed({ events, error: err('RuntimeError', 'RuntimeError: stop') })).toHaveLength(40);
});
