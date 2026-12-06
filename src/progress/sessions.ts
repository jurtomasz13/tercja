import { db } from '../library/db';
import type { HandsChoice } from '../practice/engine';
import type { ScoreCounts } from '../practice/score';

export type SessionMode = 'wait' | 'flow' | 'free';

export interface SessionRecord extends ScoreCounts {
  id?: number;
  /** Null for free play. */
  songId: string | null;
  /** Copied so the history still reads well after the song is deleted. */
  songTitle: string;
  startedAt: number;
  practiceSec: number;
  mode: SessionMode;
  hands: HandsChoice;
  speed: number;
  finished: boolean;
  weakMeasures: number[];
}

/** Sessions shorter than this are accidental starts and are not saved. */
export const MIN_SESSION_SEC = 10;

/**
 * Writes the session that is going on: its first save adds it to the history, later saves update the same entry.
 * Saves run one after another, so the id from the first is known before the next starts. Each save is tied to
 * the entry of the moment it was called, so a save still waiting when a new session starts updates the old one.
 */
export class SessionWriter {
  private readonly put: (session: SessionRecord) => Promise<number>;
  private entry: { id?: number } = {};
  private queue: Promise<void> = Promise.resolve();

  constructor(put = putSession) {
    this.put = put;
  }

  save(session: Omit<SessionRecord, 'id'>, onError: (error: unknown) => void): void {
    if (session.practiceSec < MIN_SESSION_SEC) return;
    const entry = this.entry;
    this.queue = this.queue
      .then(async () => {
        // A new record must not carry an `id` property at all, or IndexedDB will not generate the key.
        entry.id = await this.put(entry.id === undefined ? session : { ...session, id: entry.id });
      })
      .catch(onError);
  }

  /** The next save starts a new history entry. */
  startNew(): void {
    this.entry = {};
  }
}

async function putSession(session: SessionRecord): Promise<number> {
  return (await db()).put('sessions', session);
}

export async function listSessions(): Promise<SessionRecord[]> {
  const sessions = await (await db()).getAll('sessions');
  return sessions.sort((a, b) => b.startedAt - a.startedAt);
}
