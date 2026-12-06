export interface ScoreCounts {
  hits: number;
  misses: number;
  wrong: number;
}

/**
 * Accuracy rule: correct notes divided by everything that was judged, so wrong keys lower the score
 * just like skipped notes and pressing many keys at random does not pay off. Null when nothing was judged.
 */
export function accuracy(counts: ScoreCounts): number | null {
  const judged = counts.hits + counts.misses + counts.wrong;
  return judged === 0 ? null : counts.hits / judged;
}

export type Medal = 'bronze' | 'silver' | 'gold' | 'perfect';

/** Thresholds follow Piano Marvel's medal levels (80/90/96/100%), familiar to many learners. */
export const MEDAL_MIN_ACCURACY: Record<Medal, number> = { bronze: 0.8, silver: 0.9, gold: 0.96, perfect: 1 };

export function medalFor(value: number | null): Medal | null {
  if (value === null) return null;
  const medals: Medal[] = ['perfect', 'gold', 'silver', 'bronze'];
  return medals.find((medal) => value >= MEDAL_MIN_ACCURACY[medal]) ?? null;
}

export const MEDAL_LABELS: Record<Medal, string> = {
  bronze: 'Brąz',
  silver: 'Srebro',
  gold: 'Złoto',
  perfect: 'Bez błędu',
};
