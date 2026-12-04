import type { Block } from './blocks';
import type { World } from './world';

export type Vec3 = { x: number; y: number; z: number };
/** 0=north(-z), 1=east(+x), 2=south(+z), 3=west(-x). Turning right is +1 mod 4. */
export type Facing = 0 | 1 | 2 | 3;
/** pos is the cell the 1-block-tall robot occupies. */
export type BotState = { pos: Vec3; facing: Facing };

/** Block name to count; Infinity means unlimited and never goes down. */
export type Inventory = Record<string, number>;

export type ApiName = 'move' | 'turn' | 'say' | 'place' | 'dig' | 'look' | 'count';

export interface Level {
  id: number;
  size: Vec3;
  fills: { from: Vec3; to: Vec3; block: Block }[];
  bot: BotState;
  player: Vec3;
  goal: { type: 'reach'; at: Vec3 };
  /** print is always allowed. */
  api: ApiName[];
  /** What the robot carries at the start of every run. */
  inventory?: Inventory;
  startCode: string;
  reference: string;
}

export type RunEvent =
  | { kind: 'move'; line: number; from: Vec3; to: Vec3; ok: boolean; reason?: 'wall' | 'edge' | 'water' }
  | { kind: 'turn'; line: number; facing: Facing }
  | { kind: 'say'; line: number; text: string }
  | { kind: 'place'; line: number; at: Vec3; block: string; ok: boolean; reason?: 'full' | 'none' | 'edge' }
  | { kind: 'dig'; line: number; at: Vec3; block: string; ok: boolean; reason?: 'empty' | 'hard' | 'edge' }
  | { kind: 'look'; line: number; at: Vec3; block: string }
  | { kind: 'print'; line: number; text: string };

/** raw is the last traceback line in English ('' for our own errors). */
export type PyErrorInfo = { type: string; line: number | null; ko: string; raw: string };

/** world is the world as the run left it; said is the last bot.say text. */
export type RunResult = { events: RunEvent[]; error: PyErrorInfo | null; success: boolean; final: BotState; world: World; said: string | null };
