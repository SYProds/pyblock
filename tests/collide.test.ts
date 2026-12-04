import { expect, test } from 'bun:test';
import { moveAABB } from '../src/render/collide';
import { Block } from '../src/shared/blocks';
import { World } from '../src/shared/world';

const HALF = { x: 0.3, y: 0.75 };
function floor() {
  const w = new World({ x: 5, y: 5, z: 5 });
  w.fill({ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 4 }, Block.Grass);
  return w;
}

test('falling lands on the floor', () => {
  const r = moveAABB(floor(), { x: 2.5, y: 3, z: 2.5 }, HALF, { x: 0, y: -5, z: 0 });
  expect(r.pos.y).toBeCloseTo(1, 5);
  expect(r.onGround).toBe(true);
});

test('walking into a wall stops at its face', () => {
  const w = floor();
  w.fill({ x: 4, y: 1, z: 0 }, { x: 4, y: 2, z: 4 }, Block.Stone);
  const r = moveAABB(w, { x: 2.5, y: 1, z: 2.5 }, HALF, { x: 2, y: 0, z: 0 });
  expect(r.pos.x).toBeCloseTo(4 - HALF.x, 4);
  expect(r.pos.z).toBeCloseTo(2.5, 5);
});

test('free movement in the air is not blocked and not grounded', () => {
  const r = moveAABB(floor(), { x: 2.5, y: 2, z: 2.5 }, HALF, { x: 0.5, y: 0.2, z: 0 });
  expect(r.pos.x).toBeCloseTo(3, 9);
  expect(r.pos.y).toBeCloseTo(2.2, 9);
  expect(r.pos.z).toBeCloseTo(2.5, 9);
  expect(r.onGround).toBe(false);
});

test('water does not hold the avatar up', () => {
  const w = floor();
  w.set(2, 0, 2, Block.Water);
  const r = moveAABB(w, { x: 2.5, y: 1, z: 2.5 }, { x: 0.2, y: 0.75 }, { x: 0, y: -0.5, z: 0 });
  expect(r.pos.y).toBeCloseTo(0.5, 5);
  expect(r.onGround).toBe(false);
});
