import * as THREE from 'three';
import { Block } from '../shared/blocks';
import { ATLAS_COLS, type Face } from './mesher';

const T = { grassTop: 0, grassSide: 1, dirt: 2, stone: 3, woodSide: 4, woodTop: 5, plank: 6, glass: 7, sand: 8, water: 9, ore: 10, brick: 11, goal: 12, red: 13, orange: 14, yellow: 15, green: 16, blue: 17, purple: 18 };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Px = (x: number, y: number, r: () => number) => [number, number, number];
const jitter = (c: [number, number, number], r: () => number, amt = 18): [number, number, number] => {
  const d = (r() - 0.5) * amt;
  return [c[0] + d, c[1] + d, c[2] + d];
};

/** Flat colour with a darker 1px border and a little noise, so colour blocks read at phone size. */
const flat = (c: [number, number, number]): Px => (x, y, r) =>
  x === 0 || y === 0 || x === 15 || y === 15 ? [c[0] * 0.72, c[1] * 0.72, c[2] * 0.72] : jitter(c, r, 12);

/** A faint darker line on two edges, so neighbouring path cells show a 1-texel border between them and can be counted. */
const edged = (p: Px): Px => (x, y, r) => (x === 0 || y === 0 ? (p(x, y, r).map((c) => c * 0.8) as [number, number, number]) : p(x, y, r));

// y = 0 is the top row of the tile.
const PAINT: Record<number, Px> = {
  [T.grassTop]: edged((_x, _y, r) => jitter([88, 168, 72], r, 30)),
  [T.grassSide]: (x, y, r) => (y < 3 + ((x * 7) % 3 === 0 ? 1 : 0) ? jitter([88, 168, 72], r, 30) : jitter([134, 96, 67], r, 26)),
  [T.dirt]: (_x, _y, r) => jitter([134, 96, 67], r, 26),
  [T.stone]: edged((x, y, r) => jitter((x * 3 + y * 5) % 11 === 0 ? [104, 106, 112] : [140, 142, 148], r, 20)),
  [T.woodSide]: (x, _y, r) => jitter(x % 4 === 0 ? [92, 62, 38] : [122, 86, 52], r, 14),
  [T.woodTop]: (x, y, r) => jitter(Math.round(Math.hypot(x - 7.5, y - 7.5)) % 3 === 0 ? [120, 84, 50] : [176, 136, 86], r, 10),
  [T.plank]: edged((x, y, r) => jitter(y % 4 === 3 || (y % 8 < 4 ? x === 3 : x === 11) ? [128, 92, 56] : [190, 148, 96], r, 12)),
  [T.glass]: (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 || (x === y + 3 && x < 8) ? [220, 240, 250] : [170, 215, 235]),
  [T.sand]: edged((_x, _y, r) => jitter([222, 206, 150], r, 16)),
  [T.water]: (x, y, r) => jitter((x + y * 2) % 7 === 0 ? [90, 150, 230] : [52, 110, 200], r, 10),
  [T.ore]: (x, y, r) => ((x * 5 + y * 3) % 13 < 2 ? jitter([60, 200, 210], r, 30) : jitter([140, 142, 148], r, 20)),
  [T.brick]: (x, y, r) => (y % 4 === 3 || (y % 8 < 4 ? x % 8 === 0 : x % 8 === 4) ? [200, 196, 186] : jitter([170, 74, 56], r, 18)),
  [T.goal]: (x, y) => ((x >> 2) + (y >> 2)) % 2 === 0 ? [255, 214, 64] : [255, 248, 220],
  [T.red]: flat([225, 40, 40]),
  [T.orange]: flat([255, 135, 20]),
  [T.yellow]: flat([255, 224, 20]), // solid, so it is never mistaken for the checkered goal
  [T.green]: flat([50, 175, 60]),
  [T.blue]: flat([35, 105, 235]),
  [T.purple]: flat([150, 50, 200]),
};

const TILE: Partial<Record<Block, number>> = {
  [Block.Dirt]: T.dirt, [Block.Stone]: T.stone, [Block.Plank]: T.plank, [Block.Glass]: T.glass, [Block.Sand]: T.sand,
  [Block.Water]: T.water, [Block.Ore]: T.ore, [Block.Brick]: T.brick, [Block.Goal]: T.goal,
  [Block.Red]: T.red, [Block.Orange]: T.orange, [Block.Yellow]: T.yellow, [Block.Green]: T.green, [Block.Blue]: T.blue, [Block.Purple]: T.purple,
};

export function tileOf(b: Block, face: Face): number {
  if (b === Block.Grass) return face === 2 ? T.grassTop : face === 3 ? T.dirt : T.grassSide;
  if (b === Block.Wood) return face === 2 || face === 3 ? T.woodTop : T.woodSide;
  return TILE[b] ?? T.stone;
}

/** 32 tiles of 16×16 px in one row, painted from code (spec §9). */
export function createAtlas(): { texture: THREE.CanvasTexture; tile: typeof tileOf } {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(ATLAS_COLS * 16, 16);
  for (const [t, paint] of Object.entries(PAINT)) {
    const r = rng(Number(t) * 977 + 13);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const [cr, cg, cb] = paint(x, y, r);
        const i = (y * ATLAS_COLS * 16 + Number(t) * 16 + x) * 4;
        img.data[i] = cr; img.data[i + 1] = cg; img.data[i + 2] = cb; img.data[i + 3] = 255;
      }
  }
  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, tile: tileOf };
}
