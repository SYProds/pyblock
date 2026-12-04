import { buildWorld } from '../shared/rules';
import type { Level, RunResult } from '../shared/types';
import { World } from '../shared/world';
import { lang } from '../ui/strings';
import { toPyError } from './errors';

export const TIMEOUT_MS = 2000;

/** Runs code in a worker; kills and replaces the worker when it runs too long or is stopped. */
export class PyClient {
  private worker!: Worker;
  private broken = false;
  private lastLine: number | null = null;
  private finish: ((r: RunResult) => void) | null = null;
  private timer = 0;
  private level!: Level;

  constructor() {
    this.spawn();
  }

  private spawn() {
    const w = (this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
    this.broken = false;
    w.onmessage = (e) => {
      if (w !== this.worker) return; // a message from a worker we already replaced
      const m = e.data;
      if (m.type === 'beat') this.lastLine = m.line;
      else if (m.type === 'start') this.timer = self.setTimeout(() => this.kill({ ...toPyError('Timeout', ''), line: this.lastLine }), TIMEOUT_MS);
      else if (m.type === 'result') {
        // MicroPython's line tracing stays broken after "maximum recursion depth exceeded": start a fresh one.
        if (m.result.error?.type === 'RuntimeError') this.replace();
        this.done({ ...m.result, world: World.revive(m.result.world) });
      }
    };
    // The worker script itself failed to load. No respawn here (it would loop); the next run tries once more.
    w.onerror = (e) => {
      this.broken = true;
      this.fail({ ...toPyError('LoadError', ''), raw: e.message ?? '' });
    };
  }

  private replace() {
    this.worker.terminate();
    this.spawn();
  }

  private done(r: RunResult) {
    clearTimeout(this.timer);
    const f = this.finish;
    this.finish = null;
    f?.(r);
  }

  private fail(error: RunResult['error']) {
    if (this.finish) this.done({ events: [], error, success: false, final: this.level.bot, world: buildWorld(this.level), said: null });
  }

  private kill(error: RunResult['error']) {
    this.replace();
    this.fail(error);
  }

  run(level: Level, code: string): Promise<RunResult> {
    if (this.finish) this.stop();
    if (this.broken) this.replace();
    this.level = level;
    this.lastLine = null;
    return new Promise((resolve) => {
      this.finish = resolve;
      this.worker.postMessage({ level, code, lang });
    });
  }

  get busy() {
    return !!this.finish;
  }

  /** Abandons a run in progress; its promise resolves with no events and no error. */
  stop() {
    if (this.finish) this.kill(null);
  }
}
