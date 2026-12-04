/** Best stars per level id, saved in localStorage; a blocked storage (sandboxed frame) just keeps progress in memory. */
export type Progress = { stars: Record<number, number> };

const KEY = 'pyblock.progress';
const store = (): Pick<Storage, 'getItem' | 'setItem'> | undefined => { try { return localStorage; } catch { return undefined; } };

export function loadProgress(storage = store()): Progress {
  try {
    const s = JSON.parse(storage?.getItem(KEY) ?? '{}')?.stars;
    return { stars: s && typeof s === 'object' ? s : {} };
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
