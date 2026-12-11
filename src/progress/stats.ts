import { accuracy } from '../practice/score';
import type { SessionRecord } from './sessions';

export interface DayTotal {
  day: string;
  minutes: number;
}

export interface SongProgress {
  attempts: number;
  bestAccuracy: number | null;
  lastPlayedAt: number;
  history: Array<{ at: number; accuracy: number }>;
}

/** Local calendar day of a timestamp, as YYYY-MM-DD. */
export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function daysBefore(timestamp: number, days: number): number {
  const date = new Date(timestamp);
  date.setDate(date.getDate() - days);
  return date.getTime();
}

function minutesByDay(sessions: readonly SessionRecord[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const session of sessions) {
    const key = dayKey(session.startedAt);
    totals.set(key, (totals.get(key) ?? 0) + session.practiceSec / 60);
  }
  return totals;
}

/** Practice minutes for each of the last `days` days, oldest first, ending with the day of `now`. */
export function practiceByDay(sessions: readonly SessionRecord[], now: number, days: number): DayTotal[] {
  const totals = minutesByDay(sessions);
  return Array.from({ length: days }, (_, i) => {
    const day = dayKey(daysBefore(now, days - 1 - i));
    return { day, minutes: totals.get(day) ?? 0 };
  });
}

/**
 * Streak rule: number of days in a row with any practice, ending today. A streak that ended yesterday
 * still counts, because the player may practise later today.
 */
export function streak(sessions: readonly SessionRecord[], now: number): number {
  const practised = minutesByDay(sessions);
  let offset = practised.has(dayKey(now)) ? 0 : 1;
  let count = 0;
  while (practised.has(dayKey(daysBefore(now, offset)))) {
    count++;
    offset++;
  }
  return count;
}

/**
 * Best result rule: only attempts played to the end count for the best result, the medal and the chart. A perfect
 * first minute of a song is not a perfect song. Interrupted attempts still count as attempts and as practice time.
 */
export function songProgress(sessions: readonly SessionRecord[]): Map<string, SongProgress> {
  const bySong = new Map<string, SongProgress>();
  const chronological = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const session of chronological) {
    if (session.songId === null) continue;
    const progress = bySong.get(session.songId) ?? { attempts: 0, bestAccuracy: null, lastPlayedAt: 0, history: [] };
    progress.attempts++;
    progress.lastPlayedAt = session.startedAt;
    const value = session.finished ? accuracy(session) : null;
    if (value !== null) {
      progress.history.push({ at: session.startedAt, accuracy: value });
      progress.bestAccuracy = Math.max(progress.bestAccuracy ?? 0, value);
    }
    bySong.set(session.songId, progress);
  }
  return bySong;
}

export function totalMinutes(sessions: readonly SessionRecord[]): number {
  return sessions.reduce((sum, session) => sum + session.practiceSec / 60, 0);
}
