import { describe, expect, it } from 'vitest';
import type { SessionRecord } from './sessions';
import { measureTrouble, practiceByDay, practiceDaysByWeek, practiceThisWeek, songProgress, weekStreak, worstStretch } from './stats';

const at = (month: number, day: number, hour: number) => new Date(2026, month - 1, day, hour).getTime();

/** A finished flow attempt of "Oda do radości" with 9 of 10 notes, unless overridden. */
function session(startedAt: number, overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    songId: 'oda',
    songTitle: 'Oda do radości',
    startedAt,
    practiceSec: 180,
    mode: 'flow',
    hands: 'both',
    speed: 1,
    hits: 9,
    misses: 1,
    wrong: 0,
    timingCredit: 9,
    hesitations: null,
    finished: true,
    troubleMeasures: [],
    ...overrides,
  };
}

const freePlay = (startedAt: number, minutes: number) =>
  session(startedAt, { songId: null, songTitle: 'Wolna gra', mode: 'free', practiceSec: minutes * 60, hits: 0, misses: 0, timingCredit: null, troubleMeasures: null });

// Sunday evening; this week runs from Monday 30 November to Sunday 6 December.
const sunday = at(12, 6, 20);

describe('practiceByDay', () => {
  it('adds up minutes per local day and fills days without practice with zero', () => {
    const sessions = [freePlay(at(12, 6, 8), 10), freePlay(at(12, 6, 19), 5), freePlay(at(12, 4, 23), 20)];
    expect(practiceByDay(sessions, sunday, 3)).toEqual([
      { day: '2026-12-04', minutes: 20 },
      { day: '2026-12-05', minutes: 0 },
      { day: '2026-12-06', minutes: 15 },
    ]);
  });

  it('lists this week from Monday to Sunday, also from the middle of the week', () => {
    const week = practiceThisWeek([freePlay(at(12, 1, 9), 5)], at(12, 2, 12));
    expect(week.map((day) => day.day)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(week[1]!.minutes).toBe(5);
  });
});

describe('weeks with the goal', () => {
  const twoWeeksOfTwoDays = [
    freePlay(at(11, 17, 9), 5),
    freePlay(at(11, 24, 9), 5),
    freePlay(at(11, 26, 9), 5),
    freePlay(at(11, 26, 18), 5),
    freePlay(at(12, 1, 9), 5),
    freePlay(at(12, 3, 9), 5),
  ];

  it('counts the days with practice in each week, Monday to Sunday', () => {
    expect(practiceDaysByWeek(twoWeeksOfTwoDays, sunday, 3)).toEqual([
      { week: '2026-11-16', days: 1 },
      { week: '2026-11-23', days: 2 },
      { week: '2026-11-30', days: 2 },
    ]);
  });

  it('counts weeks in a row that met the goal', () => {
    expect(weekStreak(twoWeeksOfTwoDays, sunday, 2)).toBe(2);
    expect(weekStreak(twoWeeksOfTwoDays, sunday, 3)).toBe(0);
  });

  it('does not break the streak while the current week is still going', () => {
    expect(weekStreak(twoWeeksOfTwoDays, at(12, 8, 12), 2)).toBe(2);
  });
});

describe('songProgress', () => {
  it('counts every attempt but takes the best, typical and first-of-day score only from finished attempts in tempo', () => {
    const progress = songProgress([
      session(at(12, 5, 10), { hits: 6, misses: 4, timingCredit: 6 }),
      session(at(12, 6, 10), { hits: 8, misses: 2, timingCredit: 8 }),
      session(at(12, 6, 11), { hits: 10, misses: 0, timingCredit: 7 }),
      session(at(12, 6, 12), { hits: 10, misses: 0, timingCredit: 10, finished: false }),
      session(at(12, 6, 13), { mode: 'wait', hits: 10, misses: 0, timingCredit: null, hesitations: 2 }),
      freePlay(at(12, 6, 14), 5),
    ]);
    expect([...progress.keys()]).toEqual(['oda']);
    const oda = progress.get('oda')!;
    expect(oda.attempts).toBe(5);
    expect(oda.history.map((point) => point.score)).toEqual([0.6, 0.8, 0.7]);
    expect(oda.history[2]).toMatchObject({ notes: 1, rhythm: 0.7 });
    expect(oda.bestScore).toBeCloseTo(0.8);
    expect(oda.typicalScore).toBeCloseTo(0.7);
    expect(oda.firstOfDayScore).toBeCloseTo(0.8);
    expect(oda.lastWait?.hesitations).toBe(2);
    expect(oda.lastPlayedAt).toBe(at(12, 6, 13));
  });

  it('scores entries saved before rhythm scoring on their notes', () => {
    const older = session(at(12, 6, 10), { timingCredit: null });
    expect(songProgress([older]).get('oda')!.bestScore).toBeCloseTo(0.9);
  });
});

describe('measure trouble', () => {
  it('counts trouble per measure in the last finished attempts and suggests the worst stretch', () => {
    const sessions = [
      session(at(12, 6, 16), { troubleMeasures: [3, 4] }),
      session(at(12, 6, 15), { troubleMeasures: [4], finished: false }),
      session(at(12, 6, 14), { troubleMeasures: [3, 4, 7] }),
      session(at(12, 6, 13), { troubleMeasures: null }),
      session(at(12, 6, 12), { troubleMeasures: [0] }),
    ];
    const trouble = measureTrouble(sessions, 8);
    expect(trouble).toEqual({ attempts: 3, counts: [1, 0, 0, 2, 2, 0, 0, 1] });
    expect(worstStretch(trouble)).toEqual({ first: 3, last: 4, count: 2 });
  });

  it('suggests nothing when the recent attempts had no trouble', () => {
    expect(worstStretch(measureTrouble([session(at(12, 6, 12))], 4))).toBeNull();
  });
});
