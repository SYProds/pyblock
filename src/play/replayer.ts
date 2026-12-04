import type { RunEvent } from '../shared/types';

type Opts = {
  /** t goes 0→1 over the event; t === 1 is always delivered last. */
  apply(ev: RunEvent, t: number): void;
  onLine(n: number | null): void;
  onSay(text: string): void;
  onPrint(text: string): void;
  stepMs?: number;
};

/** Turns recorded events into timed animation. Time only advances through update(), so it is testable. */
export class Replayer {
  private events: RunEvent[] = [];
  private i = 0;
  private elapsed = 0;
  private started = false;
  private resolve: ((r: 'done' | 'cancelled') => void) | null = null;

  constructor(private o: Opts) {}

  private step = 300;

  private duration(ev: RunEvent) {
    return ev.kind === 'print' ? 0 : ev.kind === 'say' ? 2 * this.step : this.step;
  }

  /** Long programs speed up so a replay stays around 15 s at ×1 (never below 40 ms a step); a faster base scales all of it. */
  private setStep() {
    const old = this.step;
    this.step = ((this.o.stepMs ?? 300) / 300) * Math.max(40, Math.min(300, 15000 / Math.max(1, this.events.length)));
    this.elapsed *= this.step / old; // the event in progress keeps how far it has got
  }

  /** Takes effect at once, also in the middle of a replay. */
  setSpeed(stepMs: number) {
    this.o.stepMs = stepMs;
    this.setStep();
  }

  play(events: RunEvent[]): Promise<'done' | 'cancelled'> {
    this.cancel();
    this.events = events;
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
