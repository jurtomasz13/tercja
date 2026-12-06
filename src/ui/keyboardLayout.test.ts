import { describe, expect, it } from 'vitest';
import { keyAt, keyRange, layoutKeys } from './keyboardLayout';

describe('keyRange', () => {
  it('shows all 88 keys when asked or when there are no notes', () => {
    expect(keyRange([60], true)).toEqual({ low: 21, high: 108 });
    expect(keyRange([], false)).toEqual({ low: 21, high: 108 });
  });

  it('covers the song with whole octaves, at least two of them', () => {
    expect(keyRange([60, 64, 67], false)).toEqual({ low: 48, high: 71 });
    expect(keyRange([43, 79], false)).toEqual({ low: 36, high: 83 });
    expect(keyRange([22, 30], false)).toEqual({ low: 21, high: 47 });
  });
});

describe('layoutKeys', () => {
  it('lays out a full piano as 52 white and 36 black keys across the width', () => {
    const keys = layoutKeys({ low: 21, high: 108 }, 520);
    expect(keys.filter((key) => !key.black)).toHaveLength(52);
    expect(keys.filter((key) => key.black)).toHaveLength(36);
    const lastWhite = keys[keys.length - 1]!;
    expect(lastWhite.x + lastWhite.width).toBeCloseTo(520);
  });

  it('finds black keys only in the upper part of the keyboard', () => {
    const keys = layoutKeys({ low: 60, high: 71 }, 70);
    // C4 spans 0..10, C#4 is centred on x = 10.
    expect(keyAt(keys, 9, true)).toBe(61);
    expect(keyAt(keys, 9, false)).toBe(60);
    expect(keyAt(keys, 75, false)).toBeNull();
  });
});
