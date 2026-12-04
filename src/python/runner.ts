import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { buildWorld, dig, isGoalMet, look, place, stepForward, targetCell, turn, type Where } from '../shared/rules';
import type { BotState, Inventory, Level, RunEvent, RunResult } from '../shared/types';
import type { World } from '../shared/world';
import { BOT_PY } from './bot_py';
import { toPyError } from './errors';

export const MAX_EVENTS = 2000;
/** What bot.count reports for an unlimited block. */
const UNLIMITED = 999;

/** One per JS realm (page or worker): MicroPython keeps its proxy tables on globalThis. */
export async function createRunner(o: { wasmUrl: string; onBeat?: (line: number) => void }) {
  const mp = await loadMicroPython({ url: o.wasmUrl });
  // State of the run in progress; the JS module below closes over it.
  let world: World, bot: BotState, events: RunEvent[], inv: Inventory, said: string | null;
  const push = (ev: RunEvent) => (events.length >= MAX_EVENTS ? false : (events.push(ev), true));
  /** An event's line, and the top-level line that called the function it is in (only when that is another line). */
  const at = (line: number, top: number) => (top && top !== line ? { line, top } : { line });

  mp.registerJsModule('_bot', {
    move(dir: 'forward' | 'back', n: number, line: number, top: number): number {
      let moved = 0;
      for (let i = 0; i < n; i++) {
        const r = stepForward(world, bot, dir);
        const from = bot.pos;
        if (!push(r.ok ? { kind: 'move', ...at(line, top), from, to: r.to, ok: true } : { kind: 'move', ...at(line, top), from, to: from, ok: false, reason: r.reason, ...(dir === 'back' && { back: true as const }) })) return -1;
        if (!r.ok) break;
        bot = { ...bot, pos: r.to };
        moved++;
      }
      return moved;
    },
    // Record first, change after: a kid's try/except around the cap must not leave a change without its event.
    turn(side: 'left' | 'right', line: number, top: number): number {
      const facing = turn(bot.facing, side);
      if (!push({ kind: 'turn', ...at(line, top), facing })) return -1;
      bot = { ...bot, facing };
      return 0;
    },
    say(text: string, line: number, top: number): number {
      if (!push({ kind: 'say', ...at(line, top), text })) return -1;
      said = text;
      return 0;
    },
    // place/dig/look answer -1 at the event cap (bot_py raises TooManyActions)
    place(block: string, where: Where, line: number, top: number): number {
      if (events.length >= MAX_EVENTS) return -1; // check before touching the world
      const r = place(world, bot, inv, block, where);
      return push({ kind: 'place', ...at(line, top), at: r.at, block, ok: r.ok, ...(r.ok ? {} : { reason: r.reason }) }) ? +r.ok : -1;
    },
    dig(where: Where, line: number, top: number): string | number {
      if (events.length >= MAX_EVENTS) return -1;
      const seen = look(world, bot, where);
      const r = dig(world, bot, inv, where);
      return push({ kind: 'dig', ...at(line, top), at: r.at, block: r.ok ? r.block : seen, ok: r.ok, ...(r.ok ? {} : { reason: r.reason }) }) ? (r.ok ? r.block : '') : -1;
    },
    look(where: Where, line: number, top: number): string | number {
      const block = look(world, bot, where);
      return push({ kind: 'look', ...at(line, top), at: targetCell(bot, where), block }) ? block : -1;
    },
    // Infinity (unlimited) becomes a plain big int that still prints as a number
    count: (block: string) => Math.min(inv[block] ?? 0, UNLIMITED),
    out: (text: string, line: number, top: number) => (push({ kind: 'print', ...at(line, top), text }) ? 0 : -1),
    beat: (line: number) => o.onBeat?.(line),
  });
  mp.runPython(BOT_PY);
  const pyRun = mp.globals.get('_run');

  return {
    run(level: Level, code: string): RunResult {
      world = buildWorld(level);
      bot = { pos: { ...level.bot.pos }, facing: level.bot.facing };
      events = [];
      inv = { ...level.inventory };
      said = null;
      let error = null;
      try {
        pyRun(code, level.api.join(','));
      } catch (e: any) {
        error = toPyError(e?.type ?? e?.name ?? 'Error', String(e?.message ?? e), code);
      }
      return { events, error, success: !error && isGoalMet(level, bot, world, said), final: bot, world, said };
    },
  };
}
