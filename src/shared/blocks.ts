export enum Block { Air = 0, Grass, Dirt, Stone, Wood, Plank, Glass, Sand, Water, Ore, Brick, Goal, Red, Orange, Yellow, Green, Blue, Purple }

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
  { name: 'red', solid: true },
  { name: 'orange', solid: true },
  { name: 'yellow', solid: true },
  { name: 'green', solid: true },
  { name: 'blue', solid: true },
  { name: 'purple', solid: true },
];

/** Blocks a kid may place (names are the Python API's block names). */
export const PLACEABLE = ['plank', 'stone', 'brick', 'sand', 'glass', 'wood', 'red', 'orange', 'yellow', 'green', 'blue', 'purple'];

export const blockByName = (name: string): Block | undefined => {
  const i = BLOCKS.findIndex((b) => b.name === name);
  return i < 0 ? undefined : (i as Block);
};

export const isSolid = (b: Block) => BLOCKS[b].solid;
