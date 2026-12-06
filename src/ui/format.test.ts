import { describe, expect, it } from 'vitest';
import { formatAttempts, formatDays, formatSemitones } from './format';

describe('Polish counts', () => {
  it('picks the noun form the number needs', () => {
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 102].map(formatAttempts)).toEqual([
      '1 podejście',
      '2 podejścia',
      '4 podejścia',
      '5 podejść',
      '11 podejść',
      '12 podejść',
      '14 podejść',
      '21 podejść',
      '22 podejścia',
      '25 podejść',
      '102 podejścia',
    ]);
    expect([0, 1, 3].map(formatDays)).toEqual(['0 dni', '1 dzień', '3 dni']);
  });

  it('keeps the sign of a transposition and chooses the form by its size', () => {
    expect([-1, -3, 0, 7].map(formatSemitones)).toEqual(['-1 półton', '-3 półtony', '0 półtonów', '7 półtonów']);
  });
});
