import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { buildWorld, isGoalMet, stepForward, turn } from '../shared/rules';
import type { BotState, Level, RunEvent, RunResult } from '../shared/types';
import type { World } from '../shared/world';
import { BOT_PY } from './bot_py';
import { toPyError } from './errors';

export const MAX_EVENTS = 2000;

/** One per JS realm (page or worker): MicroPython keeps its proxy tables on globalThis. */
export async function createRunner(o: { wasmUrl: string; onBeat?: (line: number) => void }) {
  const mp = await loadMicroPython({ url: o.wasmUrl });
  // State of the run in progress; the JS module below closes over it.
  let world: World, bot: BotState, events: RunEvent[];
  const push = (ev: RunEvent) => (events.length >= MAX_EVENTS ? false : (events.push(ev), true));

  mp.registerJsModule('_bot', {
    move(dir: 'forward' | 'back', n: number, line: number): number {
      let moved = 0;
      for (let i = 0; i < n; i++) {
        const r = stepForward(world, bot, dir);
        const from = bot.pos;
        if (!push(r.ok ? { kind: 'move', line, from, to: r.to, ok: true } : { kind: 'move', line, from, to: from, ok: false, reason: r.reason })) return -1;
        if (!r.ok) break;
        bot = { ...bot, pos: r.to };
        moved++;
      }
      return moved;
    },
    turn(side: 'left' | 'right', line: number): number {
      bot = { ...bot, facing: turn(bot.facing, side) };
      return push({ kind: 'turn', line, facing: bot.facing }) ? 0 : -1;
    },
    say: (text: string, line: number) => (push({ kind: 'say', line, text }) ? 0 : -1),
    out: (text: string, line: number) => (push({ kind: 'print', line, text }) ? 0 : -1),
    beat: (line: number) => o.onBeat?.(line),
  });
  mp.runPython(BOT_PY);
  const pyRun = mp.globals.get('_run');

  return {
    run(level: Level, code: string): RunResult {
      world = buildWorld(level);
      bot = { pos: { ...level.bot.pos }, facing: level.bot.facing };
      events = [];
      let error = null;
      try {
        pyRun(code, level.api.join(','));
      } catch (e: any) {
        error = toPyError(e?.type ?? e?.name ?? 'Error', String(e?.message ?? e));
      }
      return { events, error, success: !error && isGoalMet(level, bot), final: bot };
    },
  };
}
