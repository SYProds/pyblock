import { expect, test } from 'bun:test';
import { isUnlocked, loadProgress, saveStars } from '../src/ui/progress';

const fake = () => { const m: Record<string, string> = {}; return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => void (m[k] = v) }; };
const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };

test('saves the best stars and reloads them', () => {
  const s = fake();
  let p = saveStars(loadProgress(s), 1, 2, s);
  p = saveStars(p, 1, 1, s);
  expect(p.stars[1]).toBe(2);
  expect(loadProgress(s).stars).toEqual({ 1: 2 });
  expect(saveStars(p, 1, 3, s).stars[1]).toBe(3);
});

test('level 1 is open; level n+1 opens once n has stars', () => {
  const p = saveStars({ stars: {} }, 1, 1, fake());
  expect([0, 1, 2].map((i) => isUnlocked(p, i))).toEqual([true, true, false]);
});

test('a throwing storage still progresses in memory', () => {
  const p = saveStars(loadProgress(throwing), 1, 3, throwing);
  expect(isUnlocked(p, 1)).toBe(true);
});

test('garbage in storage means no progress', () => {
  expect(loadProgress({ getItem: () => '{oops', setItem: () => {} }).stars).toEqual({});
});
