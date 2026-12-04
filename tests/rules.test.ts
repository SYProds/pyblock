import { expect, test } from 'bun:test';
import { Block } from '../src/shared/blocks';
import { World } from '../src/shared/world';
import { stepForward, turn } from '../src/shared/rules';
import type { BotState } from '../src/shared/types';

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

test('a hole is an edge and water is water', () => {
  const w = floor();
  w.set(2, 0, 1, Block.Air);
  expect(stepForward(w, north(), 'forward')).toEqual({ ok: false, reason: 'edge' });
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
