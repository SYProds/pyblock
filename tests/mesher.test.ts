import { expect, test } from 'bun:test';
import { tileOf } from '../src/render/atlas';
import { aoLevel, ATLAS_COLS, buildMesh, type MeshData } from '../src/render/mesher';
import { Block } from '../src/shared/blocks';
import { World } from '../src/shared/world';

const tile = () => 0;
const faces = (m: MeshData) => m.positions.length / 12;

test('a lone block has 6 faces', () => {
  const w = new World({ x: 3, y: 3, z: 3 });
  w.set(1, 1, 1, Block.Stone);
  const m = buildMesh(w, tile);
  expect(m.positions.length).toBe(6 * 4 * 3);
  expect(m.indices.length).toBe(36);
  expect(m.uvs.length).toBe(6 * 4 * 2);
  expect(m.colors.length).toBe(6 * 4 * 3);
});

test('two touching blocks hide the shared faces', () => {
  const w = new World({ x: 3, y: 3, z: 3 });
  w.set(0, 0, 0, Block.Stone);
  w.set(1, 0, 0, Block.Stone);
  expect(faces(buildMesh(w, tile))).toBe(10);
});

test('ambient occlusion darkens floor corners next to a block', () => {
  const w = new World({ x: 3, y: 3, z: 3 });
  w.fill({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 2 }, Block.Grass);
  w.set(1, 1, 1, Block.Stone);
  const m = buildMesh(w, tile);
  // find the top face of floor block (0,0,1): 4 vertices with normal +y inside x∈[0,1], z∈[1,2]
  let found = false;
  for (let q = 0; q < faces(m); q++) {
    const vs = [0, 1, 2, 3].map((k) => q * 4 + k);
    if (!vs.every((v) => m.normals[v * 3 + 1] === 1)) continue;
    const xs = vs.map((v) => m.positions[v * 3]), zs = vs.map((v) => m.positions[v * 3 + 2]);
    if (Math.min(...xs) !== 0 || Math.max(...xs) !== 1 || Math.min(...zs) !== 1 || Math.max(...zs) !== 2) continue;
    found = true;
    for (const v of vs) {
      const bright = m.colors[v * 3];
      if (m.positions[v * 3] === 1) expect(bright).toBeLessThan(1);
      else expect(bright).toBe(1);
    }
  }
  expect(found).toBe(true);
});

test('aoLevel follows the 0fps rule', () => {
  expect(aoLevel(true, true, false)).toBe(0);
  expect(aoLevel(false, false, false)).toBe(3);
  expect(aoLevel(true, false, true)).toBe(1);
});

test('the six colour blocks each get their own tile inside the atlas', () => {
  const colours = [Block.Red, Block.Orange, Block.Yellow, Block.Green, Block.Blue, Block.Purple];
  const tiles = colours.map((b) => tileOf(b, 4));
  expect(new Set(tiles).size).toBe(6);
  for (const t of tiles) expect(t).toBeLessThan(ATLAS_COLS);
  expect(tiles).not.toContain(tileOf(Block.Stone, 4)); // not the fallback
  expect(tiles).not.toContain(tileOf(Block.Goal, 4));
});
