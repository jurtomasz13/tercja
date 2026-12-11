export interface ScoreCounts {
  hits: number;
  misses: number;
  wrong: number;
  /** Sum of `TIMING_CREDIT` over the hits; null where timing is not judged (wait mode, free play, older entries). */
  timingCredit: number | null;
}

/** How close to its note a key was played in flow mode, from the closest. */
export type TimingGrade = 'exact' | 'good' | 'edge';

/**
 * Partial credit for timing, like graded judgements in rhythm games: a note played noticeably early or late is
 * still the right note, but it does not sound right.
 */
export const TIMING_CREDIT: Record<TimingGrade, number> = { exact: 1, good: 0.7, edge: 0.35 };

const judged = (counts: ScoreCounts) => counts.hits + counts.misses + counts.wrong;

/**
 * Notes rule: correct notes divided by everything that was judged, so wrong keys lower the score just like skipped
 * notes and pressing many keys at random does not pay off. Null when nothing was judged.
 */
export function accuracy(counts: ScoreCounts): number | null {
  return judged(counts) === 0 ? null : counts.hits / judged(counts);
}

/** Rhythm rule: average timing credit of the notes that were hit. Null when timing is not judged or nothing was hit. */
export function rhythm(counts: ScoreCounts): number | null {
  return counts.timingCredit === null || counts.hits === 0 ? null : counts.timingCredit / counts.hits;
}

/**
 * Score rule: each judged note earns its timing credit, so the score is the notes result times the rhythm result.
 * Where timing is not judged every hit earns full credit and the score equals the notes result.
 */
export function score(counts: ScoreCounts): number | null {
  return judged(counts) === 0 ? null : (counts.timingCredit ?? counts.hits) / judged(counts);
}

export type Medal = 'bronze' | 'silver' | 'gold' | 'perfect';

/** Thresholds follow Piano Marvel's medal levels (80/90/96/100%), familiar to many learners. */
export const MEDAL_MIN_SCORE: Record<Medal, number> = { bronze: 0.8, silver: 0.9, gold: 0.96, perfect: 1 };

export function medalFor(value: number | null): Medal | null {
  if (value === null) return null;
  const medals: Medal[] = ['perfect', 'gold', 'silver', 'bronze'];
  return medals.find((medal) => value >= MEDAL_MIN_SCORE[medal]) ?? null;
}

export const MEDAL_LABELS: Record<Medal, string> = {
  bronze: 'Brąz',
  silver: 'Srebro',
  gold: 'Złoto',
  perfect: 'Bez błędu',
};

/** A wait-mode result from which the results suggest playing in tempo. */
export const READY_FOR_FLOW_ACCURACY = 0.9;
