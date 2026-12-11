import { accuracy, rhythm, score } from '../practice/score';
import { median } from '../shared/median';
import type { SessionRecord } from './sessions';

export interface DayTotal {
  day: string;
  minutes: number;
}

export interface WeekTotal {
  /** Monday of the week, YYYY-MM-DD. */
  week: string;
  days: number;
}

export interface AttemptPoint {
  at: number;
  score: number;
  notes: number;
  rhythm: number | null;
  speed: number;
}

export interface SongProgress {
  attempts: number;
  lastPlayedAt: number;
  /** Finished attempts in tempo (flow mode), oldest first. */
  history: AttemptPoint[];
  bestScore: number | null;
  /** Median score of the last `TYPICAL_ATTEMPTS` finished attempts in tempo. */
  typicalScore: number | null;
  /** Score of the first finished attempt in tempo on the last day the song was played in tempo. */
  firstOfDayScore: number | null;
  /** Latest finished attempt in wait mode. */
  lastWait: SessionRecord | null;
}

export interface MeasureTrouble {
  /** How many finished attempts were looked at. */
  attempts: number;
  /** For each measure, in how many of those attempts it had trouble. */
  counts: number[];
}

export interface Stretch {
  first: number;
  last: number;
  /** In how many of the attempts looked at these measures had trouble. */
  count: number;
}

export const TYPICAL_ATTEMPTS = 5;
export const TROUBLE_ATTEMPTS = 5;
/** A suggested loop stays short enough to repeat many times. */
const LONGEST_SUGGESTED_LOOP = 4;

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

/** Monday of the local week of a timestamp (weeks start on Monday, as in Poland). */
function weekStart(timestamp: number): number {
  const date = new Date(timestamp);
  return daysBefore(timestamp, (date.getDay() + 6) % 7);
}

function minutesByDay(sessions: readonly SessionRecord[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const session of sessions) {
    const key = dayKey(session.startedAt);
    totals.set(key, (totals.get(key) ?? 0) + session.practiceSec / 60);
  }
  return totals;
}

/** Practice minutes for each of the `days` days ending with the day of `end`, oldest first. */
export function practiceByDay(sessions: readonly SessionRecord[], end: number, days: number): DayTotal[] {
  const totals = minutesByDay(sessions);
  return Array.from({ length: days }, (_, i) => {
    const day = dayKey(daysBefore(end, days - 1 - i));
    return { day, minutes: totals.get(day) ?? 0 };
  });
}

function daysPractised(practised: Map<string, number>, monday: number): number {
  return Array.from({ length: 7 }, (_, day) => dayKey(daysBefore(monday, -day))).filter((key) => practised.has(key)).length;
}

/** Practice minutes for each day of the week of `now`, Monday first. */
export function practiceThisWeek(sessions: readonly SessionRecord[], now: number): DayTotal[] {
  return practiceByDay(sessions, daysBefore(weekStart(now), -6), 7);
}

/** Number of days with any practice in each of the last `weeks` weeks, oldest first, ending with the week of `now`. */
export function practiceDaysByWeek(sessions: readonly SessionRecord[], now: number, weeks: number): WeekTotal[] {
  const practised = minutesByDay(sessions);
  const monday = weekStart(now);
  return Array.from({ length: weeks }, (_, i) => {
    const start = daysBefore(monday, (weeks - 1 - i) * 7);
    return { week: dayKey(start), days: daysPractised(practised, start) };
  });
}

/**
 * Week streak rule: weeks in a row in which the player practised on at least `goalDays` days, ending with the last
 * week. The current week counts once its goal is met and does not break the streak before it ends. Counting weeks
 * instead of days lets the player take days off without losing the streak.
 */
export function weekStreak(sessions: readonly SessionRecord[], now: number, goalDays: number): number {
  const practised = minutesByDay(sessions);
  let monday = weekStart(now);
  let count = daysPractised(practised, monday) >= goalDays ? 1 : 0;
  for (monday = daysBefore(monday, 7); daysPractised(practised, monday) >= goalDays; monday = daysBefore(monday, 7)) count++;
  return count;
}

/**
 * Best result rule: the best result, the medal and the chart come only from attempts played in tempo (flow mode) to
 * the end. A perfect first minute of a song is not a perfect song, and wait mode does not check the rhythm.
 * Interrupted attempts and wait mode still count as attempts and as practice time.
 */
export function songProgress(sessions: readonly SessionRecord[]): Map<string, SongProgress> {
  const bySong = new Map<string, SongProgress>();
  const chronological = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  for (const session of chronological) {
    if (session.songId === null) continue;
    const progress = bySong.get(session.songId) ?? {
      attempts: 0,
      lastPlayedAt: 0,
      history: [],
      bestScore: null,
      typicalScore: null,
      firstOfDayScore: null,
      lastWait: null,
    };
    progress.attempts++;
    progress.lastPlayedAt = session.startedAt;
    if (session.finished && session.mode === 'wait') progress.lastWait = session;
    const value = session.finished && session.mode === 'flow' ? score(session) : null;
    if (value !== null) {
      const previous = progress.history[progress.history.length - 1];
      if (!previous || dayKey(previous.at) !== dayKey(session.startedAt)) progress.firstOfDayScore = value;
      progress.history.push({ at: session.startedAt, score: value, notes: accuracy(session)!, rhythm: rhythm(session), speed: session.speed });
      progress.bestScore = Math.max(progress.bestScore ?? 0, value);
      progress.typicalScore = median(progress.history.slice(-TYPICAL_ATTEMPTS).map((point) => point.score));
    }
    bySong.set(session.songId, progress);
  }
  return bySong;
}

/** Trouble in each measure over the last `TROUBLE_ATTEMPTS` finished attempts of a song (`sessions` newest first). */
export function measureTrouble(sessions: readonly SessionRecord[], measureCount: number): MeasureTrouble {
  const recent = sessions.filter((session) => session.finished && session.troubleMeasures !== null).slice(0, TROUBLE_ATTEMPTS);
  const counts: number[] = Array.from({ length: measureCount }, () => 0);
  for (const session of recent) {
    for (const measure of session.troubleMeasures!) if (measure < measureCount) counts[measure]!++;
  }
  return { attempts: recent.length, counts };
}

/** The measures that had trouble most often: the first run of them, at most `LONGEST_SUGGESTED_LOOP` long. */
export function worstStretch({ counts }: MeasureTrouble): Stretch | null {
  const count = Math.max(0, ...counts);
  if (count === 0) return null;
  const first = counts.indexOf(count);
  let last = first;
  while (last + 1 < counts.length && counts[last + 1] === count && last - first + 1 < LONGEST_SUGGESTED_LOOP) last++;
  return { first, last, count };
}

export function totalMinutes(sessions: readonly SessionRecord[]): number {
  return sessions.reduce((sum, session) => sum + session.practiceSec / 60, 0);
}
