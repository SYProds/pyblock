import type { RunEvent } from '../shared/types';

type Opts = {
  /** t goes 0→1 over the event; t === 1 is always delivered last. */
  apply(ev: RunEvent, t: number): void;
  onLine(n: number | null): void;
  onSay(text: string): void;
  onPrint(text: string): void;
  stepMs?: number;
};

/**
 * The events a run's replay shows: a run stopped by the action cap shows its first 30 (2,000 would take minutes), and a function
 * that called itself until the recursion limit about 2 s of it; any other run shows all of them.
 */
export function replayed(r: { events: RunEvent[]; error: { type: string; raw: string } | null }) {
  if (r.error?.type === 'TooManyActions') return r.events.slice(0, 30);
  if (r.error?.type === 'RuntimeError' && r.error.raw.includes('recursion')) return r.events.slice(0, 7);
  return r.events;
}

/** Turns recorded events into timed animation. Time only advances through update(), so it is testable. */
export class Replayer {
  private events: RunEvent[] = [];
  private i = 0;
  private elapsed = 0;
  private started = false;
  private resolve: ((r: 'done' | 'cancelled') => void) | null = null;

  constructor(private o: Opts) {}

  private step = 300;
  private demo = false;

  private duration(ev: RunEvent) {
    return ev.kind === 'print' ? 0 : ev.kind === 'say' ? 2 * this.step : this.step;
  }

  /** Long programs speed up so a replay stays around 15 s at ×1 (never below 40 ms a step); a faster base scales all of it.
   *  A demo plays at half speed, so its line captions can be read, unless that takes it past about 7 s. */
  private setStep() {
    const old = this.step, n = Math.max(1, this.events.length);
    const step = ((this.o.stepMs ?? 300) / 300) * Math.max(40, Math.min(300, 15000 / n));
    this.step = this.demo ? Math.min(2 * step, Math.max(step, 7000 / n)) : step;
    this.elapsed *= this.step / old; // the event in progress keeps how far it has got
  }

  /** Takes effect at once, also in the middle of a replay. */
  setSpeed(stepMs: number) {
    this.o.stepMs = stepMs;
    this.setStep();
  }

  play(events: RunEvent[], demo = false): Promise<'done' | 'cancelled'> {
    this.cancel();
    this.events = events;
    this.demo = demo;
    this.setStep();
    this.i = 0;
    this.elapsed = 0;
    this.started = false;
    return new Promise((r) => (this.resolve = r));
  }

  cancel() {
    this.finish('cancelled');
  }

  get playing() {
    return !!this.resolve;
  }

  private finish(how: 'done' | 'cancelled') {
    const r = this.resolve;
    if (!r) return;
    this.resolve = null;
    this.events = [];
    this.o.onLine(null);
    r(how);
  }

  update(dtMs: number) {
    if (!this.resolve) return;
    this.elapsed += dtMs;
    while (this.i < this.events.length) {
      const ev = this.events[this.i];
      if (!this.started) {
        this.started = true;
        this.o.onLine(ev.line);
        if (ev.kind === 'say') this.o.onSay(ev.text);
        if (ev.kind === 'print') this.o.onPrint(ev.text);
      }
      const dur = this.duration(ev);
      if (this.elapsed < dur) {
        this.o.apply(ev, this.elapsed / dur);
        return;
      }
      this.o.apply(ev, 1);
      this.elapsed -= dur;
      this.i++;
      this.started = false;
    }
    this.finish('done');
  }
}
