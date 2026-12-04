import { Block } from './blocks';
import type { Vec3 } from './types';

export class World {
  readonly size: Vec3;
  private data: Uint8Array;

  constructor(size: Vec3, data?: Uint8Array) {
    this.size = { ...size };
    this.data = data ?? new Uint8Array(size.x * size.y * size.z);
  }

  /** Rebuilds a World from its structured-clone copy (postMessage drops the prototype). */
  static revive(w: World): World {
    return new World(w.size, w.data);
  }

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.size.x && y < this.size.y && z < this.size.z;
  }

  get(x: number, y: number, z: number): Block {
    return this.inBounds(x, y, z) ? this.data[(y * this.size.z + z) * this.size.x + x] : Block.Air;
  }

  set(x: number, y: number, z: number, b: Block): void {
    if (this.inBounds(x, y, z)) this.data[(y * this.size.z + z) * this.size.x + x] = b;
  }

  /** Both corners inclusive, in any order. */
  fill(a: Vec3, b: Vec3, block: Block): void {
    for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++)
      for (let z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++)
        for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) this.set(x, y, z, block);
  }

  clone(): World {
    return new World(this.size, this.data.slice());
  }
}
