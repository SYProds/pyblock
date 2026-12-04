import { Block } from '../shared/blocks';
import type { World } from '../shared/world';

export type MeshData = { positions: Float32Array; normals: Float32Array; uvs: Float32Array; colors: Float32Array; indices: Uint32Array };
export type Face = 0 | 1 | 2 | 3 | 4 | 5; // +x, -x, +y, -y, +z, -z

type V = [number, number, number];
// u × v = n, so corners (-,-), (+,-), (+,+), (-,+) wind counter-clockwise seen from outside.
const FACES: { n: V; u: V; v: V }[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const BRIGHT = [0.45, 0.65, 0.82, 1];
const ATLAS_COLS = 16; // shortcut: one row of 16 tiles, enough for the phase-1 block set; add rows past 16 tiles
const INSET = 0.5 / 16; // half a texel of a 16px tile, stops neighbouring tiles bleeding in

export function aoLevel(side1: boolean, side2: boolean, corner: boolean): 0 | 1 | 2 | 3 {
  return side1 && side2 ? 0 : ((3 - (+side1 + +side2 + +corner)) as 0 | 1 | 2 | 3);
}

/** Face culling + per-vertex AO. Every non-air block is drawn opaque.
 *  shortcut: whole level is one mesh (max 64×32×64) and water/glass are opaque; split into chunks / add a transparent pass when the free island or phase-2 levels need it. */
export function buildMesh(w: World, tile: (b: Block, face: Face) => number): MeshData {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const filled = (x: number, y: number, z: number) => w.get(x, y, z) !== Block.Air;
  for (let y = 0; y < w.size.y; y++)
    for (let z = 0; z < w.size.z; z++)
      for (let x = 0; x < w.size.x; x++) {
        const b = w.get(x, y, z);
        if (b === Block.Air) continue;
        FACES.forEach(({ n, u, v }, f) => {
          const ox = x + n[0], oy = y + n[1], oz = z + n[2];
          if (filled(ox, oy, oz)) return;
          const t = tile(b, f as Face);
          const base = pos.length / 3;
          const ao: number[] = [];
          for (const [du, dv] of CORNERS) {
            const s1 = filled(ox + du * u[0], oy + du * u[1], oz + du * u[2]);
            const s2 = filled(ox + dv * v[0], oy + dv * v[1], oz + dv * v[2]);
            const c = filled(ox + du * u[0] + dv * v[0], oy + du * u[1] + dv * v[1], oz + du * u[2] + dv * v[2]);
            const a = aoLevel(s1, s2, c);
            ao.push(a);
            for (let k = 0; k < 3; k++) pos.push([x, y, z][k] + 0.5 + 0.5 * (n[k] + du * u[k] + dv * v[k]));
            nor.push(...n);
            col.push(BRIGHT[a], BRIGHT[a], BRIGHT[a]);
            // Side faces keep texture "up" = world +y; top/bottom use the two tangents as-is.
            const a01 = (du + 1) / 2, b01 = (dv + 1) / 2;
            const [tu, tv] = u[1] === 1 ? [b01, a01] : [a01, b01];
            uv.push((t + INSET + tu * (1 - 2 * INSET)) / ATLAS_COLS, INSET + tv * (1 - 2 * INSET));
          }
          // Split the quad along the diagonal that keeps AO symmetric.
          if (ao[0] + ao[2] < ao[1] + ao[3]) idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
          else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        });
      }
  return { positions: new Float32Array(pos), normals: new Float32Array(nor), uvs: new Float32Array(uv), colors: new Float32Array(col), indices: new Uint32Array(idx) };
}
