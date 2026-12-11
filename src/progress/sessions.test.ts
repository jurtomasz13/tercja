import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionWriter, type SessionRecord } from './sessions';

function attempt(hits: number, finished: boolean): Omit<SessionRecord, 'id'> {
  return {
    songId: 'twinkle',
    songTitle: 'Twinkle, Twinkle, Little Star',
    startedAt: new Date(2026, 11, 6, 18).getTime(),
    practiceSec: 19,
    mode: 'flow',
    hands: 'both',
    speed: 1.5,
    hits,
    misses: 62,
    wrong: 1,
    timingCredit: hits,
    hesitations: null,
    finished,
    troubleMeasures: [2, 4, 6],
  };
}

/** An in-memory history whose writes finish later, like IndexedDB. */
function slowHistory() {
  const stored = new Map<number, SessionRecord>();
  let nextId = 1;
  const put = async (session: SessionRecord): Promise<number> => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    const id = 'id' in session ? session.id! : nextId++;
    stored.set(id, { ...session, id });
    return id;
  };
  return { stored, put };
}

const failOnError = (error: unknown) => {
  throw error;
};

describe('SessionWriter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('updates the finished attempt even when a new attempt starts before the save completes', async () => {
    const history = slowHistory();
    const writer = new SessionWriter(history.put);

    writer.save(attempt(2, true), failOnError);
    // "Zamknij" on the results: the attempt is saved once more, then a new one starts at once.
    writer.save(attempt(2, true), failOnError);
    writer.startNew();
    writer.save(attempt(5, false), failOnError);
    await vi.runAllTimersAsync();

    expect([...history.stored.values()].map(({ id, hits, finished }) => ({ id, hits, finished }))).toEqual([
      { id: 1, hits: 2, finished: true },
      { id: 2, hits: 5, finished: false },
    ]);
  });

  it('does not save an attempt shorter than ten seconds', async () => {
    const history = slowHistory();
    const writer = new SessionWriter(history.put);

    expect(writer.save({ ...attempt(1, false), practiceSec: 9 }, failOnError)).toBe(false);
    await vi.runAllTimersAsync();

    expect(history.stored.size).toBe(0);
  });
});
