import { describe, expect, it } from 'vitest';
import { estimateLatency } from './latency';

const clicks = [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500];

describe('estimateLatency', () => {
  it('takes the median delay, so one stray press does not skew it', () => {
    const presses = [1040, 1545, 2038, 2550, 3042, 3700, 4044, 4541];
    // The average would be 62.5 ms because of the 200 ms press; the median stays at 43 ms.
    expect(estimateLatency(clicks, presses)).toBe(43);
  });

  it('never returns a negative correction for a player who rushes', () => {
    expect(estimateLatency(clicks, clicks.map((time) => time - 30))).toBe(0);
  });

  it('gives up when fewer than five clicks were answered', () => {
    expect(estimateLatency(clicks, [1040, 1545, 2038, 2550])).toBeNull();
  });
});
