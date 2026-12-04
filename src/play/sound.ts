import { sfxr } from 'jsfxr';

export type SoundName = 'move' | 'place' | 'dig' | 'success' | 'fail';

const PRESETS: Record<SoundName, string> = { move: 'blipSelect', place: 'click', dig: 'hitHurt', success: 'powerUp', fail: 'jump' };
export const MIN_GAP_MS = 80;

/** A fast replay must not machine-gun: one sound per MIN_GAP_MS. */
export const allowed = (last: number, now: number) => now - last >= MIN_GAP_MS;

export function createSound() {
  let ctx: AudioContext | null = null, gain: GainNode | null = null, last = -Infinity, gesture = false;
  const defs: Partial<Record<SoundName, object>> = {}; // presets are random per generate: make each once
  const bufs: Partial<Record<SoundName, AudioBuffer>> = {};
  // Browsers keep audio locked until the first tap or key.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (gesture = true), { once: true, capture: true });
  const api = {
    muted: false,
    play(name: SoundName) {
      const now = performance.now();
      if (api.muted || !gesture || (name !== 'success' && !allowed(last, now))) return; // the finale is never swallowed
      last = now;
      try {
        if (!ctx) {
          ctx = new AudioContext();
          gain = ctx.createGain();
          gain.gain.value = 0.3;
          gain.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
        const buf = (bufs[name] ??= sfxr.toWebAudio((defs[name] ??= sfxr.generate(PRESETS[name])), ctx).buffer!);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(gain!);
        src.start();
      } catch {} // blocked or missing audio must never break the game
    },
  };
  return api;
}
