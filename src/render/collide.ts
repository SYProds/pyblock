import { isSolid } from '../shared/blocks';
import type { Vec3 } from '../shared/types';
import type { World } from '../shared/world';

const EPS = 1e-6;
const MAX_STEP = 0.45; // below the smallest half-width we care about, so fast moves cannot tunnel

/** Moves an axis-aligned box (pos = bottom centre) through the voxel world, axis by axis (x, y, z). */
export function moveAABB(w: World, pos: Vec3, half: { x: number; y: number }, delta: Vec3): { pos: Vec3; onGround: boolean } {
  const p = { ...pos };
  let onGround = false;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(delta.x), Math.abs(delta.y), Math.abs(delta.z)) / MAX_STEP));
  const hits = () => {
    for (let y = Math.floor(p.y + EPS); y <= Math.floor(p.y + 2 * half.y - EPS); y++)
      for (let z = Math.floor(p.z - half.x + EPS); z <= Math.floor(p.z + half.x - EPS); z++)
        for (let x = Math.floor(p.x - half.x + EPS); x <= Math.floor(p.x + half.x - EPS); x++)
          if (isSolid(w.get(x, y, z))) return { x, y, z };
    return null;
  };
  for (let i = 0; i < n; i++) {
    for (const a of ['x', 'y', 'z'] as const) {
      const d = delta[a] / n;
      if (!d) continue;
      p[a] += d;
      const h = hits();
      if (!h) continue;
      if (a === 'y') {
        if (d < 0) { p.y = h.y + 1; onGround = true; } else p.y = h.y - 2 * half.y;
      } else p[a] = d > 0 ? h[a] - half.x : h[a] + 1 + half.x;
    }
  }
  return { pos: p, onGround };
}
