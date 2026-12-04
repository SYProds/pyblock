import { Block } from '../src/shared/blocks';
import type { ApiName, Inventory, Level } from '../src/shared/types';

export const WASM_PATH = 'node_modules/@micropython/micropython-webassembly-pyscript/micropython-settrace.wasm';

/** 9x9 grass floor, robot at (4,1,8) facing north, goal 3 cells ahead. */
export function fixtureLevel(o: { api?: ApiName[]; waterAt?: { x: number; z: number }; inventory?: Inventory } = {}): Level {
  const fills: Level['fills'] = [{ from: { x: 0, y: 0, z: 0 }, to: { x: 8, y: 0, z: 8 }, block: Block.Grass }];
  if (o.waterAt) fills.push({ from: { x: o.waterAt.x, y: 0, z: o.waterAt.z }, to: { x: o.waterAt.x, y: 0, z: o.waterAt.z }, block: Block.Water });
  return {
    id: 0, size: { x: 9, y: 4, z: 9 }, fills,
    bot: { pos: { x: 4, y: 1, z: 8 }, facing: 0 }, player: { x: 1, y: 1, z: 1 },
    goal: { reach: { x: 4, y: 1, z: 5 } },
    api: o.api ?? ['move', 'turn', 'say', 'place', 'dig', 'look', 'count'], inventory: o.inventory, startCode: '', reference: '', chips: [], stars: [1, 2],
  };
}

import { createRunner } from '../src/python/runner';
// MicroPython keeps proxy tables on globalThis, so all test files must share one instance.
// Never run code that hits MicroPython's recursion limit through it: line tracing stays broken afterwards.
let shared: ReturnType<typeof createRunner> | undefined;
export const getRunner = () => (shared ??= createRunner({ wasmUrl: WASM_PATH }));
