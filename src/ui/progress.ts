/** Best stars per level id, saved in localStorage; a blocked storage (sandboxed frame) just keeps progress in memory. */
export type Progress = { stars: Record<number, number> };

const KEY = 'pyblock.progress';
const store = (): Pick<Storage, 'getItem' | 'setItem'> | undefined => { try { return localStorage; } catch { return undefined; } };

export function loadProgress(storage = store()): Progress {
  try {
    const s = JSON.parse(storage?.getItem(KEY) ?? '{}')?.stars;
    // A hand-edited or corrupt value must not break the star text: keep whole numbers 0-3 only.
    const ok = Object.entries(s && typeof s === 'object' ? s : {}).filter((e): e is [string, number] => Number.isFinite(e[1]));
    return { stars: Object.fromEntries(ok.map(([id, n]) => [id, Math.min(3, Math.max(0, Math.trunc(n)))])) };
  } catch {
    return { stars: {} };
  }
}

/** Keeps the best; returns the new progress. */
export function saveStars(p: Progress, id: number, stars: number, storage = store()): Progress {
  const next = { stars: { ...p.stars, [id]: Math.max(stars, p.stars[id] ?? 0) } };
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch {}
  return next;
}

/** Level ids run 1..n in order, so the level before index i has id i. */
export const isUnlocked = (p: Progress, index: number) => index === 0 || (p.stars[index] ?? 0) > 0;
