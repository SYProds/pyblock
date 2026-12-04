import { Block } from '../shared/blocks';
import type { Level } from '../shared/types';

// Titles and NPC lines live in src/ui/i18n/*.ts, keyed by level id.

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, block: Block) =>
  ({ from: { x: x0, y: y0, z: z0 }, to: { x: x1, y: y1, z: z1 }, block });

export const LEVELS: Level[] = [
  {
    id: 1,
    size: { x: 7, y: 4, z: 7 },
    fills: [box(0, 0, 0, 6, 0, 6, Block.Grass), box(3, 0, 3, 3, 0, 3, Block.Goal)],
    bot: { pos: { x: 3, y: 1, z: 4 }, facing: 0 },
    player: { x: 1, y: 1, z: 5 },
    goal: { reach: { x: 3, y: 1, z: 3 } },
    api: ['move'],
    startCode: 'bot.move("back")\n',
    reference: 'bot.move("forward")\n',
    stars: [1, 2],
  },
  {
    id: 2,
    size: { x: 9, y: 4, z: 9 },
    fills: [
      box(0, 0, 0, 8, 0, 8, Block.Water),
      box(2, 0, 4, 2, 0, 6, Block.Grass),
      box(2, 0, 4, 4, 0, 4, Block.Grass),
      box(4, 0, 4, 4, 0, 4, Block.Goal),
      box(5, 0, 6, 7, 0, 8, Block.Stone),
    ],
    bot: { pos: { x: 2, y: 1, z: 6 }, facing: 0 },
    player: { x: 6, y: 1, z: 7 },
    goal: { reach: { x: 4, y: 1, z: 4 } },
    api: ['move', 'turn'],
    startCode: 'bot.move("forward")\nbot.move("forward")\n',
    reference: 'bot.move("forward")\nbot.move("forward")\nbot.turn("right")\nbot.move("forward")\nbot.move("forward")\n',
    stars: [5, 7],
  },
  {
    id: 3,
    size: { x: 7, y: 4, z: 11 },
    fills: [
      box(0, 0, 0, 6, 0, 10, Block.Water),
      box(2, 0, 1, 2, 0, 9, Block.Grass),
      box(2, 0, 3, 2, 0, 3, Block.Goal),
      box(3, 0, 7, 6, 0, 10, Block.Stone),
    ],
    bot: { pos: { x: 2, y: 1, z: 9 }, facing: 0 },
    player: { x: 5, y: 1, z: 9 },
    goal: { reach: { x: 2, y: 1, z: 3 } },
    api: ['move', 'turn', 'say'],
    startCode: 'bot.move("forward", 2)\n',
    reference: 'bot.move("forward", 6)\n',
    stars: [1, 2],
  },
];
