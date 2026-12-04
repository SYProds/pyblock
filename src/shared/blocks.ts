export enum Block { Air = 0, Grass, Dirt, Stone, Wood, Plank, Glass, Sand, Water, Ore, Brick, Goal }

/** name is what Python code sees. */
export const BLOCKS: { name: string; solid: boolean }[] = [
  { name: 'air', solid: false },
  { name: 'grass', solid: true },
  { name: 'dirt', solid: true },
  { name: 'stone', solid: true },
  { name: 'wood', solid: true },
  { name: 'plank', solid: true },
  { name: 'glass', solid: true },
  { name: 'sand', solid: true },
  { name: 'water', solid: false },
  { name: 'ore', solid: true },
  { name: 'brick', solid: true },
  { name: 'goal', solid: true },
];

export const isSolid = (b: Block) => BLOCKS[b].solid;
