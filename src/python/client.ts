import type { Level, RunResult } from '../shared/types';
import { toPyError } from './errors';

export const TIMEOUT_MS = 2000;

/** Runs code in a worker; kills and replaces the worker when it runs too long or is stopped. */
export class PyClient {
  private worker!: Worker;
  private lastLine: number | null = null;
  private finish: ((r: RunResult) => void) | null = null;
  private timer = 0;
  private level!: Level;

  constructor() {
    this.spawn();
  }

  private spawn() {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'beat') this.lastLine = m.line;
      else if (m.type === 'start') this.timer = self.setTimeout(() => this.kill({ ...toPyError('Timeout', ''), line: this.lastLine }), TIMEOUT_MS);
      else if (m.type === 'result') this.done(m.result);
    };
    this.worker.onerror = (e) => this.kill({ type: 'Error', line: null, ko: toPyError('Error', '').ko, raw: e.message ?? '' });
  }

  private done(r: RunResult) {
    clearTimeout(this.timer);
    const f = this.finish;
    this.finish = null;
    f?.(r);
  }

  private kill(error: RunResult['error']) {
    this.worker.terminate();
    this.spawn();
    this.done({ events: [], error, success: false, final: this.level.bot });
  }

  run(level: Level, code: string): Promise<RunResult> {
    if (this.finish) this.stop();
    this.level = level;
    this.lastLine = null;
    return new Promise((resolve) => {
      this.finish = resolve;
      this.worker.postMessage({ level, code });
    });
  }

  /** Abandons a run in progress; its promise resolves with no events and no error. */
  stop() {
    if (this.finish) this.kill(null);
  }
}
