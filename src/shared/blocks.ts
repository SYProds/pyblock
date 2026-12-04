export enum Block { Air = 0, Grass, Dirt, Stone, Wood, Plank, Glass, Sand, Water, Ore, Brick, Goal, Red, Orange, Yellow, Green, Blue, Purple }

/** name is what Python code sees; color is the ghost colour of a goal's block. */
export const BLOCKS: { name: string; solid: boolean; color: string }[] = [
  { name: 'air', solid: false, color: '#ffffff' },
  { name: 'grass', solid: true, color: '#5c9e31' },
  { name: 'dirt', solid: true, color: '#8b5a2b' },
  { name: 'stone', solid: true, color: '#9e9e9e' },
  { name: 'wood', solid: true, color: '#7a5230' },
  { name: 'plank', solid: true, color: '#c9a063' },
  { name: 'glass', solid: true, color: '#bfe9f5' },
  { name: 'sand', solid: true, color: '#e6d79a' },
  { name: 'water', solid: false, color: '#3b8fd9' },
  { name: 'ore', solid: true, color: '#2a9d8f' },
  { name: 'brick', solid: true, color: '#b5533c' },
  { name: 'goal', solid: true, color: '#ffd700' },
  { name: 'red', solid: true, color: '#e53935' },
  { name: 'orange', solid: true, color: '#fb8c00' },
  { name: 'yellow', solid: true, color: '#fdd835' },
  { name: 'green', solid: true, color: '#43a047' },
  { name: 'blue', solid: true, color: '#1e88e5' },
  { name: 'purple', solid: true, color: '#8e24aa' },
];

/** Blocks a kid may place (Python API names): all but air, water and the goal flag, so dug blocks can go back. */
export const PLACEABLE = BLOCKS.map((b) => b.name).filter((n) => !['air', 'water', 'goal'].includes(n));

export const blockByName = (name: string): Block | undefined => {
  const i = BLOCKS.findIndex((b) => b.name === name);
  return i < 0 ? undefined : (i as Block);
};

export const isSolid = (b: Block) => BLOCKS[b].solid;
