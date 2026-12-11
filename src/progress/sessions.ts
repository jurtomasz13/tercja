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
  /** Chords the song waited for longer than a beat; null outside wait mode. */
  hesitations: number | null;
  /** Measures with an error, a note on the edge of the timing window or a hesitation; null for free play. */
  troubleMeasures: number[] | null;
}

/** Entries saved before rhythm scoring lack these fields: their timing, hesitations and trouble measures are unknown. */
const UNKNOWN_IN_OLDER_ENTRIES = { timingCredit: null, hesitations: null, troubleMeasures: null } as const;

function newestFirst(sessions: SessionRecord[]): SessionRecord[] {
  return sessions.map((session) => ({ ...UNKNOWN_IN_OLDER_ENTRIES, ...session })).sort((a, b) => b.startedAt - a.startedAt);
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

  /** Returns false when the session is too short to be saved. */
  save(session: Omit<SessionRecord, 'id'>, onError: (error: unknown) => void): boolean {
    if (session.practiceSec < MIN_SESSION_SEC) return false;
    const entry = this.entry;
    this.queue = this.queue
      .then(async () => {
        // A new record must not carry an `id` property at all, or IndexedDB will not generate the key.
        entry.id = await this.put(entry.id === undefined ? session : { ...session, id: entry.id });
      })
      .catch(onError);
    return true;
  }

  /** The next save starts a new history entry. */
  startNew(): void {
    this.entry = {};
  }
}

async function putSession(session: SessionRecord): Promise<number> {
  return (await db()).put('sessions', session);
}

/** All sessions, newest first. */
export async function listSessions(): Promise<SessionRecord[]> {
  return newestFirst(await (await db()).getAll('sessions'));
}

/** Sessions of one song, newest first. */
export async function listSongSessions(songId: string): Promise<SessionRecord[]> {
  return newestFirst(await (await db()).getAllFromIndex('sessions', 'bySong', songId));
}
