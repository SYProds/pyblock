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

export type Fill = { from: Vec3; to: Vec3; block: Block };
/** Every condition that is present must hold; a goal with none is never met. */
export type Goal = { reach?: Vec3; blocks?: { at: Vec3; block: Block }[]; say?: string };
export type Variant = { fills: Fill[]; goal?: Partial<Goal> };

export interface Level {
  id: number;
  size: Vec3;
  fills: Fill[];
  bot: BotState;
  player: Vec3;
  goal: Goal;
  /** Random variations: a run picks one (see applyVariant). */
  variants?: Variant[];
  /** print is always allowed. */
  api: ApiName[];
  /** What the robot carries at the start of every run. */
  inventory?: Inventory;
  startCode: string;
  reference: string;
  /** Code snippets shown as tappable chips above the editor: what this level needs that is new; meanings in S.chips. */
  chips: string[];
  /** Most code lines for 3 stars and for 2 stars; more earns 1. */
  stars: [number, number];
  /** Start camera angle in radians from straight behind the robot (default 0.35); larger shows the level from the side. */
  cameraYaw?: number;
  /** Camera distance from the robot in blocks (default 7), for levels whose build is too wide to see up close. */
  cameraDist?: number;
  /** A new concept: a see-through demo plays on first entry and at hint 2 (Task 6). true plays the start code; a string
   *  plays that code instead, to show a command the start code lacks without solving the level. */
  demo?: true | string;
}

export type RunEvent =
  | { kind: 'move'; line: number; from: Vec3; to: Vec3; ok: boolean; reason?: 'wall' | 'edge' | 'hole' | 'water' }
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
