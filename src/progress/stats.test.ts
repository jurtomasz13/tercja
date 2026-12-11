import { describe, expect, it } from 'vitest';
import type { SessionRecord } from './sessions';
import { practiceByDay, songProgress, streak } from './stats';

function session(day: number, hour: number, minutes: number, songId: string | null, hits = 0, misses = 0): SessionRecord {
  return {
    songId,
    songTitle: songId ?? 'Wolna gra',
    startedAt: new Date(2026, 11, day, hour).getTime(),
    practiceSec: minutes * 60,
    mode: songId ? 'flow' : 'free',
    hands: 'both',
    speed: 1,
    hits,
    misses,
    wrong: 0,
    finished: true,
    weakMeasures: [],
  };
}

const now = new Date(2026, 11, 6, 20).getTime();

describe('practiceByDay', () => {
  it('adds up minutes per local day and fills days without practice with zero', () => {
    const sessions = [session(6, 8, 10, 'oda'), session(6, 19, 5, null), session(4, 23, 20, 'oda')];
    expect(practiceByDay(sessions, now, 3)).toEqual([
      { day: '2026-12-04', minutes: 20 },
      { day: '2026-12-05', minutes: 0 },
      { day: '2026-12-06', minutes: 15 },
    ]);
  });
});

describe('streak', () => {
  it('counts days in a row up to today', () => {
    expect(streak([session(4, 9, 5, null), session(5, 9, 5, null), session(6, 9, 5, null)], now)).toBe(3);
  });

  it('keeps a streak that ended yesterday and breaks on a missed day', () => {
    expect(streak([session(3, 9, 5, null), session(5, 9, 5, null)], now)).toBe(1);
    expect(streak([session(3, 9, 5, null)], now)).toBe(0);
  });

  it('counts days across a month boundary', () => {
    const december1 = new Date(2026, 11, 1, 12).getTime();
    const november30 = { ...session(1, 9, 5, null), startedAt: new Date(2026, 10, 30, 9).getTime() };
    expect(streak([november30, session(1, 9, 5, null)], december1)).toBe(2);
  });
});

describe('songProgress', () => {
  it('tracks attempts, best accuracy and history per song, skipping free play', () => {
    const progress = songProgress([session(6, 10, 3, 'oda', 9, 1), session(5, 10, 3, 'oda', 6, 4), session(6, 11, 2, null)]);
    expect([...progress.keys()]).toEqual(['oda']);
    const oda = progress.get('oda')!;
    expect(oda.attempts).toBe(2);
    expect(oda.bestAccuracy).toBeCloseTo(0.9);
    expect(oda.history.map((point) => point.accuracy)).toEqual([0.6, 0.9]);
    expect(oda.lastPlayedAt).toBe(new Date(2026, 11, 6, 10).getTime());
  });

  it('takes the best result and the chart only from attempts played to the end', () => {
    const stopped = { ...session(6, 12, 1, 'oda', 12, 0), finished: false };
    const oda = songProgress([session(6, 10, 3, 'oda', 9, 1), stopped]).get('oda')!;
    expect(oda.attempts).toBe(2);
    expect(oda.bestAccuracy).toBeCloseTo(0.9);
    expect(oda.history.map((point) => point.accuracy)).toEqual([0.9]);
    expect(oda.lastPlayedAt).toBe(new Date(2026, 11, 6, 12).getTime());
  });
});
