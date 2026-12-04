import { expect, test } from 'bun:test';
import { allowed, MIN_GAP_MS } from '../src/play/sound';

test('sounds are throttled to one per gap', () => {
  expect(allowed(1000, 1000 + MIN_GAP_MS - 1)).toBe(false);
  expect(allowed(1000, 1000 + MIN_GAP_MS)).toBe(true);
  expect(allowed(-Infinity, 0)).toBe(true);
});
