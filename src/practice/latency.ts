import type { KeyEvent } from '../midi/keyInput';
import { settings } from '../settings/settings.svelte';
import { median } from '../shared/median';

/** A key counts as an answer to a click only this close to it (milliseconds). */
const MATCH_WINDOW_MS = 250;
const MIN_MATCHES = 5;

/**
 * Latency calibration rule: the player presses a key on each click; the median delay between the clicks
 * and the matching presses (never below zero) becomes the latency correction. Null when too few presses matched.
 */
export function estimateLatency(clickTimes: readonly number[], pressTimes: readonly number[]): number | null {
  const delays: number[] = [];
  for (const click of clickTimes) {
    const nearest = pressTimes.reduce<number | null>(
      (best, press) => (best === null || Math.abs(press - click) < Math.abs(best - click) ? press : best),
      null,
    );
    if (nearest !== null && Math.abs(nearest - click) <= MATCH_WINDOW_MS) delays.push(nearest - click);
  }
  if (delays.length < MIN_MATCHES) return null;
  return Math.max(0, Math.round(median(delays)));
}

/** When the player meant the key: the calibrated latency is taken off keys from the piano, screen keys have none. */
export function intendedTime(event: KeyEvent): number {
  return event.time - (event.source === 'piano' ? settings.latencyMs : 0);
}
