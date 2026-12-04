import { Block } from '../shared/blocks';
import type { Level } from '../shared/types';

// Titles and NPC lines live in src/ui/i18n/*.ts, keyed by level id.

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, block: Block) =>
  ({ from: { x: x0, y: y0, z: z0 }, to: { x: x1, y: y1, z: z1 }, block });
const cell = (x: number, y: number, z: number, block: Block) => box(x, y, z, x, y, z, block);

const MOVE_TO_DIG = ['move', 'turn', 'say', 'place', 'dig'] as const;
const NO_COUNT = [...MOVE_TO_DIG, 'look'] as const;
const ALL = [...NO_COUNT, 'count'] as const;
const COLORS = { red: Infinity, orange: Infinity, yellow: Infinity, green: Infinity, blue: Infinity, purple: Infinity };

/** Level 7's hall, cells z=10..3: O = a 2-high ore block (too high to climb), H = a hole in the floor. */
const oreOrHole = (pattern: string) => ({
  fills: [...pattern].map((c, i) => (c === 'O' ? box(2, 1, 10 - i, 2, 2, 10 - i, Block.Ore) : cell(2, 0, 10 - i, Block.Air))),
});

/** Level 9's hall, cells z=9..3: O = an ore block; the robot says how many it dug. */
const ores = (pattern: string) => ({
  fills: [...pattern].flatMap((c, i) => (c === 'O' ? [cell(2, 1, 9 - i, Block.Ore)] : [])),
  goal: { say: String([...pattern].filter((c) => c === 'O').length) },
});

/** Level 8's brick wall n cells ahead of the robot (z=12), with the flag just before it. */
const wallAhead = (n: number) => ({
  fills: [box(1, 1, 11 - n, 3, 2, 11 - n, Block.Brick), cell(2, 0, 12 - n, Block.Goal)],
  goal: { reach: { x: 2, y: 1, z: 12 - n } },
});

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
  {
    id: 4,
    size: { x: 7, y: 4, z: 12 },
    fills: [
      box(0, 0, 0, 6, 0, 11, Block.Water),
      box(2, 0, 5, 2, 0, 10, Block.Grass),
      cell(2, 0, 7, Block.Water), // the gap
      box(2, 1, 5, 2, 2, 5, Block.Stone), // too high to climb
      box(1, 0, 2, 3, 0, 4, Block.Grass),
      cell(2, 0, 4, Block.Goal),
      box(4, 0, 8, 6, 0, 11, Block.Stone),
    ],
    cameraYaw: 1, // from the side, so the stone block does not hide the flag
    bot: { pos: { x: 2, y: 1, z: 10 }, facing: 0 },
    player: { x: 5, y: 1, z: 10 },
    goal: { reach: { x: 2, y: 1, z: 4 } },
    api: [...MOVE_TO_DIG],
    inventory: { plank: 1 },
    startCode: 'bot.move("forward", 2)\nbot.place("plank", "down")\n',
    reference: 'bot.move("forward", 2)\nbot.place("plank", "down")\nbot.move("forward", 2)\nbot.dig()\nbot.move("forward", 2)\n',
    stars: [6, 8],
    demo: true,
  },
  {
    id: 5,
    size: { x: 7, y: 4, z: 13 },
    fills: [
      box(0, 0, 0, 6, 0, 12, Block.Water),
      box(2, 0, 10, 2, 0, 12, Block.Grass),
      box(1, 0, 1, 3, 0, 3, Block.Grass),
      cell(2, 0, 3, Block.Goal),
      box(4, 0, 9, 6, 0, 12, Block.Stone),
    ],
    bot: { pos: { x: 2, y: 1, z: 10 }, facing: 0 },
    player: { x: 5, y: 1, z: 11 },
    goal: { reach: { x: 2, y: 1, z: 3 } },
    api: [...MOVE_TO_DIG],
    inventory: { plank: Infinity },
    startCode: 'for i in range(2):\n    bot.place("plank", "down")\n    bot.move()\n',
    reference: 'for i in range(6):\n    bot.place("plank", "down")\n    bot.move()\nbot.move()\n',
    stars: [4, 6],
    demo: true,
  },
  {
    id: 6,
    size: { x: 8, y: 4, z: 11 },
    fills: [
      box(0, 0, 0, 7, 0, 10, Block.Water),
      box(2, 0, 7, 2, 0, 9, Block.Grass),
      box(3, 0, 6, 3, 0, 7, Block.Grass),
      box(4, 0, 5, 4, 0, 6, Block.Grass),
      cell(5, 0, 5, Block.Goal),
      box(5, 0, 8, 7, 0, 10, Block.Stone),
    ],
    bot: { pos: { x: 2, y: 1, z: 8 }, facing: 0 },
    player: { x: 6, y: 1, z: 9 },
    goal: { reach: { x: 5, y: 1, z: 5 } },
    api: [...MOVE_TO_DIG],
    startCode: 'for i in range(1):\n    bot.move()\n    bot.turn("right")\n',
    reference: 'for i in range(3):\n    bot.move()\n    bot.turn("right")\n    bot.move()\n    bot.turn("left")\n',
    stars: [5, 9],
  },
  {
    // A bridge in the sky, so a hole is a real hole.
    id: 7,
    size: { x: 7, y: 4, z: 13 },
    fills: [box(2, 0, 2, 2, 0, 12, Block.Grass), cell(2, 0, 2, Block.Goal), box(4, 0, 10, 6, 0, 12, Block.Stone)],
    variants: [oreOrHole('OHOOHOHH'), oreOrHole('HOHOOHOH'), oreOrHole('OOHHOHHO')],
    cameraYaw: 1, // from the side, so the holes between the tall ore blocks show
    bot: { pos: { x: 2, y: 1, z: 11 }, facing: 0 },
    player: { x: 5, y: 1, z: 11 },
    goal: { reach: { x: 2, y: 1, z: 2 } },
    api: [...NO_COUNT],
    inventory: { plank: Infinity },
    startCode: 'if bot.look() == "ore":\n    bot.dig()\nbot.move()\n',
    reference: 'for i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n    else:\n        bot.place("plank", "down")\n    bot.move()\nbot.move()\n',
    stars: [7, 10],
    demo: true,
  },
  {
    id: 8,
    size: { x: 8, y: 4, z: 14 },
    fills: [box(0, 0, 0, 7, 0, 13, Block.Water), box(1, 0, 1, 3, 0, 13, Block.Grass), box(5, 0, 10, 7, 0, 12, Block.Stone)],
    variants: [wallAhead(5), wallAhead(7), wallAhead(9)],
    bot: { pos: { x: 2, y: 1, z: 12 }, facing: 0 },
    player: { x: 6, y: 1, z: 11 },
    goal: {},
    api: [...NO_COUNT],
    startCode: 'while bot.look() == "brick":\n    bot.move()\n',
    reference: 'while bot.look() != "brick":\n    bot.move()\n',
    stars: [2, 4],
    demo: true,
  },
  {
    id: 9,
    size: { x: 7, y: 4, z: 13 },
    fills: [box(0, 0, 0, 6, 0, 12, Block.Water), box(2, 0, 2, 2, 0, 11, Block.Grass), cell(2, 0, 2, Block.Goal), box(4, 0, 9, 6, 0, 12, Block.Stone)],
    variants: [ores('.O.O.O.'), ores('O.O.O.O'), ores('OO.O.OO')],
    bot: { pos: { x: 2, y: 1, z: 10 }, facing: 0 },
    player: { x: 5, y: 1, z: 11 },
    goal: { reach: { x: 2, y: 1, z: 2 } },
    api: [...NO_COUNT], // no bot.count: the kid keeps the tally in a variable
    startCode: 'n = 0\nn = n + 1\nbot.say(n)\n',
    reference: 'n = 0\nfor i in range(8):\n    if bot.look() == "ore":\n        bot.dig()\n        n = n + 1\n    bot.move()\nbot.say(n)\n',
    stars: [8, 11],
    demo: true,
  },
  {
    id: 10,
    size: { x: 7, y: 4, z: 12 },
    fills: [box(0, 0, 0, 6, 0, 11, Block.Stone)], // a grey floor, so the green ghost block shows
    bot: { pos: { x: 2, y: 1, z: 5 }, facing: 0 },
    player: { x: 5, y: 1, z: 10 },
    cameraYaw: 0.8, // the wall is built along the robot's track: from the side, but not so far that its end leaves the view
    goal: { blocks: [Block.Red, Block.Orange, Block.Yellow, Block.Green, Block.Blue].map((block, i) => ({ at: { x: 2, y: 1, z: 4 + i }, block })) },
    api: [...ALL],
    inventory: COLORS,
    startCode: 'colors = ["red", "orange"]\nfor c in colors:\n    bot.place(c)\n    bot.move("back")\n',
    reference: 'colors = ["red", "orange", "yellow", "green", "blue"]\nfor c in colors:\n    bot.place(c)\n    bot.move("back")\n',
    stars: [4, 7],
    demo: true,
  },
  {
    id: 11,
    size: { x: 9, y: 4, z: 10 },
    fills: [box(0, 0, 0, 8, 0, 9, Block.Grass)],
    bot: { pos: { x: 1, y: 1, z: 6 }, facing: 0 },
    player: { x: 4, y: 1, z: 8 },
    goal: { blocks: [1, 3, 5].flatMap((x) => [1, 2].map((y) => ({ at: { x, y, z: 5 }, block: Block.Stone }))) },
    api: [...ALL],
    inventory: { stone: Infinity },
    startCode: 'def pillar():\n    bot.place("stone")\n\npillar()\n',
    reference: 'def pillar():\n    bot.place("stone")\n    bot.place("stone", "up")\n\nfor i in range(3):\n    pillar()\n    bot.turn("right")\n    bot.move("forward", 2)\n    bot.turn("left")\n',
    stars: [8, 12],
    demo: true,
  },
  {
    id: 12,
    size: { x: 7, y: 4, z: 12 },
    fills: [box(0, 0, 0, 6, 0, 11, Block.Grass)],
    bot: { pos: { x: 2, y: 1, z: 4 }, facing: 0 },
    player: { x: 5, y: 1, z: 10 },
    cameraYaw: 0.8,
    goal: { blocks: [Block.Red, Block.Red, Block.Red, Block.Blue, Block.Blue, Block.Yellow].map((block, i) => ({ at: { x: 2, y: 1, z: 3 + i }, block })) },
    api: [...ALL],
    inventory: COLORS,
    startCode: 'def wall(block, n):\n    for i in range(n):\n        bot.place(block)\n        bot.move("back")\n\nwall("red", 1)\n',
    reference: 'def wall(block, n):\n    for i in range(n):\n        bot.place(block)\n        bot.move("back")\n\nwall("red", 3)\nwall("blue", 2)\nwall("yellow", 1)\n',
    stars: [7, 10],
    demo: true,
  },
];
