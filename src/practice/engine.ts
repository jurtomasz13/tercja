import { beatSecAt, lowerBound, measureAt, type Hand, type Song, type SongNote } from '../song/song';
import { score, TIMING_CREDIT, type ScoreCounts, type TimingGrade } from './score';

export type PracticeMode = 'wait' | 'flow' | 'listen';
export type HandsChoice = 'both' | 'left' | 'right';
export type NoteState = 'pending' | 'hit' | 'missed';

export const MODE_LABELS: Record<PracticeMode, string> = {
  wait: 'Czekam na Ciebie',
  flow: 'Graj w tempie',
  listen: 'Tylko słuchaj',
};

export const HANDS_LABELS: Record<HandsChoice, string> = { both: 'Obie ręce', right: 'Prawa ręka', left: 'Lewa ręka' };

export interface Loop {
  start: number;
  end: number;
}

export interface PracticeOptions {
  mode: PracticeMode;
  hands: HandsChoice;
  speed: number;
  speedUp: boolean;
  /** Real seconds a key from the instrument takes to reach the app (latency calibration). */
  inputLatencySec: number;
}

export interface NoteGroup {
  start: number;
  notes: SongNote[];
}

export interface HitTiming {
  grade: TimingGrade;
  early: boolean;
}

export type PressResult =
  /** `timing` is null in wait mode, where timing is not judged. */
  | { kind: 'hit'; note: SongNote; timing: HitTiming | null }
  | { kind: 'wrong' }
  | { kind: 'ignored' };

export interface PracticeSummary extends ScoreCounts {
  /** Hits that were not exact, by side. */
  early: number;
  late: number;
  /** Chords the song waited for longer than a beat; null in flow mode. */
  hesitations: number | null;
  /** Measures with a wrong key, a missed note, a hit on the edge of the timing window or a hesitation; ascending. */
  troubleMeasures: number[];
}

/**
 * Largest part of a beat by which a hit in flow mode may miss its note and still get each grade. A part of the beat
 * instead of fixed seconds, so the same rhythm is judged the same way at any tempo.
 */
const GRADE_BEAT_FRACTION: Record<TimingGrade, number> = { exact: 1 / 16, good: 1 / 8, edge: 1 / 4 };
const GRADES: readonly TimingGrade[] = ['exact', 'good', 'edge'];
/**
 * Bounds of those windows in real seconds: good pianists spread the notes of a chord by 15-30 ms, and expressive
 * timing does not grow in proportion when the tempo gets slow.
 */
const MIN_WINDOW_SEC = 0.03;
const MAX_WINDOW_SEC = 0.25;
/** Notes of one hand set starting closer than this (song seconds) form one chord to press in wait mode. */
const CHORD_TOLERANCE_SEC = 0.05;
/** In wait mode a key may be pressed this many real seconds before the song reaches its chord. */
const WAIT_EARLY_SEC = 0.3;
/** In wait mode the song standing on a chord for longer than this many beats is a hesitation. */
const HESITATION_BEATS = 1;
export const SPEED_UP_STEP = 0.05;
export const SPEED_UP_MIN_SCORE = 0.9;
/** A single lucky pass proves little, so the tempo goes up only after this many good passes in a row. */
export const SPEED_UP_PASSES = 3;
export const SPEED_UP_LIMIT = 1;
const EPSILON = 1e-6;

export function isPracticed(hand: Hand, hands: HandsChoice): boolean {
  return hands === 'both' || hands === hand;
}

function groupChords(notes: readonly SongNote[]): NoteGroup[] {
  const groups: NoteGroup[] = [];
  for (const note of notes) {
    const last = groups[groups.length - 1];
    if (last && note.start - last.start <= CHORD_TOLERANCE_SEC) last.notes.push(note);
    else groups.push({ start: note.start, notes: [note] });
  }
  return groups;
}

/**
 * Judges the player's keys against a song. Pure logic: the caller moves time forward with `advance`
 * and reports keys with `press`, giving the song position at which the key was played.
 */
export class PracticeEngine {
  readonly song: Song;
  readonly mode: PracticeMode;
  readonly hands: HandsChoice;
  readonly practiced: SongNote[];
  speed: number;
  speedUp: boolean;
  position = 0;
  loop: Loop | null = null;
  waiting = false;
  finished = false;
  lastPassScore: number | null = null;
  readonly counts: ScoreCounts;

  private readonly inputLatencySec: number;
  private readonly groups: NoteGroup[];
  private readonly states: NoteState[];
  private readonly troubleMeasures = new Set<number>();
  private passCounts: ScoreCounts;
  private goodPasses = 0;
  private early = 0;
  private late = 0;
  private hesitations = 0;
  /** Real seconds the song has been standing on the current chord (wait mode). */
  private waitedSec = 0;
  private groupCursor = 0;
  private missCursor = 0;

  constructor(song: Song, options: PracticeOptions) {
    this.song = song;
    this.mode = options.mode;
    this.hands = options.hands;
    this.speed = options.speed;
    this.speedUp = options.speedUp;
    this.inputLatencySec = options.inputLatencySec;
    this.practiced = options.mode === 'listen' ? [] : song.notes.filter((note) => isPracticed(note.hand, options.hands));
    this.groups = groupChords(this.practiced);
    this.states = song.notes.map(() => 'pending');
    this.counts = this.emptyCounts();
    this.passCounts = this.emptyCounts();
  }

  stateOf(note: SongNote): NoteState {
    return this.states[note.index]!;
  }

  isPracticedNote(note: SongNote): boolean {
    return this.mode !== 'listen' && isPracticed(note.hand, this.hands);
  }

  /** Notes the player should press now: the current chord in wait mode, notes inside the timing window otherwise. */
  expectedNotes(): SongNote[] {
    if (this.mode === 'wait') {
      const group = this.groups[this.groupCursor];
      if (!group || group.start - this.position > WAIT_EARLY_SEC * this.speed) return [];
      return group.notes.filter((note) => this.states[note.index] === 'pending');
    }
    return this.notesInWindow(this.position).filter((note) => this.states[note.index] === 'pending');
  }

  /** Moves the song forward by `realDtSec` real seconds and returns the song time range that passed. */
  advance(realDtSec: number): { from: number; to: number } {
    const from = this.position;
    if (this.finished) return { from, to: from };
    let to = Math.min(from + realDtSec * this.speed, this.song.durationSec);
    this.waiting = false;
    if (this.mode === 'wait') {
      const group = this.groups[this.groupCursor];
      if (group && from >= group.start) this.waitedSec += realDtSec;
      if (group && to >= group.start) {
        to = group.start;
        this.waiting = true;
      }
    }
    if (this.loop && to >= this.loop.end) {
      const end = this.loop.end;
      if (this.mode === 'flow') this.collectMisses((note) => note.start < end);
      this.completePass();
      this.seek(this.loop.start);
      return { from, to: this.loop.end };
    }
    this.position = to;
    // A key played in time still has to travel from the instrument, so a note is missed only after that delay too.
    if (this.mode === 'flow') {
      this.collectMisses((note) => note.start + (this.windowSec('edge', note.start) + this.inputLatencySec) * this.speed < to);
    }
    if (to >= this.song.durationSec && !this.waiting) {
      if (this.mode === 'flow') this.collectMisses(() => true);
      this.finished = true;
    }
    return { from, to };
  }

  /** Judges a key pressed at song position `at` (already corrected for input latency). */
  press(pitch: number, at: number): PressResult {
    if (this.mode === 'listen' || this.finished) return { kind: 'ignored' };
    return this.mode === 'wait' ? this.pressWaiting(pitch, at) : this.pressFlowing(pitch, at);
  }

  seek(position: number): void {
    this.position = Math.min(Math.max(0, position), this.song.durationSec);
    this.finished = false;
    this.waiting = false;
    const first = lowerBound(this.practiced, this.position - EPSILON, (note) => note.start);
    for (let i = first; i < this.practiced.length; i++) this.states[this.practiced[i]!.index] = 'pending';
    this.missCursor = first;
    this.groupCursor = lowerBound(this.groups, this.position - EPSILON, (group) => group.start);
    this.waitedSec = 0;
  }

  /** A tempo chosen by the player; good passes at the old tempo no longer count towards speeding up. */
  setSpeed(speed: number): void {
    this.speed = speed;
    this.goodPasses = 0;
  }

  setLoop(loop: Loop | null): void {
    this.loop = loop;
    this.passCounts = this.emptyCounts();
    this.goodPasses = 0;
    this.lastPassScore = null;
    if (loop && (this.position < loop.start || this.position >= loop.end)) this.seek(loop.start);
  }

  summary(): PracticeSummary {
    return {
      ...this.counts,
      early: this.early,
      late: this.late,
      hesitations: this.mode === 'wait' ? this.hesitations : null,
      troubleMeasures: [...this.troubleMeasures].sort((a, b) => a - b),
    };
  }

  private pressWaiting(pitch: number, at: number): PressResult {
    const group = this.groups[this.groupCursor];
    if (!group || at < group.start - WAIT_EARLY_SEC * this.speed) return this.registerWrong(at);
    const note = group.notes.find((n) => n.pitch === pitch && this.states[n.index] === 'pending');
    if (!note) {
      return group.notes.some((n) => n.pitch === pitch) ? { kind: 'ignored' } : this.registerWrong(at);
    }
    this.states[note.index] = 'hit';
    this.tally('hits');
    if (group.notes.every((n) => this.states[n.index] === 'hit')) {
      if (this.waitedSec > (HESITATION_BEATS * beatSecAt(this.song, group.start)) / this.speed) {
        this.hesitations++;
        this.troubleMeasures.add(group.notes[0]!.measure);
      }
      this.groupCursor++;
      this.waiting = false;
      this.waitedSec = 0;
    }
    return { kind: 'hit', note, timing: null };
  }

  private pressFlowing(pitch: number, at: number): PressResult {
    let best: SongNote | null = null;
    for (const note of this.notesInWindow(at)) {
      if (note.pitch !== pitch || this.states[note.index] !== 'pending') continue;
      if (!best || Math.abs(note.start - at) < Math.abs(best.start - at)) best = note;
    }
    if (!best) return this.registerWrong(at);
    const offsetSec = (at - best.start) / this.speed;
    const noteStart = best.start;
    const grade = GRADES.find((g) => Math.abs(offsetSec) <= this.windowSec(g, noteStart)) ?? 'edge';
    this.states[best.index] = 'hit';
    this.tally('hits', TIMING_CREDIT[grade]);
    if (grade === 'edge') this.troubleMeasures.add(best.measure);
    if (grade !== 'exact') {
      if (offsetSec < 0) this.early++;
      else this.late++;
    }
    return { kind: 'hit', note: best, timing: { grade, early: offsetSec < 0 } };
  }

  /** Real seconds by which a hit at song time `at` may miss its note and still get `grade`, at the current tempo. */
  private windowSec(grade: TimingGrade, at: number): number {
    const beatSec = beatSecAt(this.song, at) / this.speed;
    return Math.min(MAX_WINDOW_SEC, Math.max(MIN_WINDOW_SEC, beatSec * GRADE_BEAT_FRACTION[grade]));
  }

  /** Practised notes that a key played at song time `at` may still hit in flow mode. */
  private notesInWindow(at: number): SongNote[] {
    const notes: SongNote[] = [];
    const reach = MAX_WINDOW_SEC * this.speed;
    for (let i = lowerBound(this.practiced, at - reach, (n) => n.start); i < this.practiced.length; i++) {
      const note = this.practiced[i]!;
      if (note.start > at + reach) break;
      if (Math.abs(note.start - at) <= this.windowSec('edge', note.start) * this.speed) notes.push(note);
    }
    return notes;
  }

  private registerWrong(at: number): PressResult {
    this.tally('wrong');
    this.troubleMeasures.add(measureAt(this.song.measureStarts, at));
    return { kind: 'wrong' };
  }

  /** Marks as missed every pending note, in song order, for which `isOver` holds. */
  private collectMisses(isOver: (note: SongNote) => boolean): void {
    while (this.missCursor < this.practiced.length && isOver(this.practiced[this.missCursor]!)) {
      const note = this.practiced[this.missCursor]!;
      if (this.states[note.index] === 'pending') {
        this.states[note.index] = 'missed';
        this.tally('misses');
        this.troubleMeasures.add(note.measure);
      }
      this.missCursor++;
    }
  }

  private completePass(): void {
    this.lastPassScore = score(this.passCounts);
    const good = this.lastPassScore !== null && this.lastPassScore >= SPEED_UP_MIN_SCORE;
    this.goodPasses = good ? this.goodPasses + 1 : 0;
    if (this.speedUp && this.goodPasses >= SPEED_UP_PASSES && this.speed < SPEED_UP_LIMIT) {
      this.speed = Math.min(SPEED_UP_LIMIT, Math.round((this.speed + SPEED_UP_STEP) * 100) / 100);
      this.goodPasses = 0;
    }
    this.passCounts = this.emptyCounts();
  }

  private emptyCounts(): ScoreCounts {
    return { hits: 0, misses: 0, wrong: 0, timingCredit: this.mode === 'flow' ? 0 : null };
  }

  /** `credit` is the timing credit of a hit in flow mode. */
  private tally(kind: 'hits' | 'misses' | 'wrong', credit?: number): void {
    for (const counts of [this.counts, this.passCounts]) {
      counts[kind]++;
      if (credit !== undefined && counts.timingCredit !== null) counts.timingCredit += credit;
    }
  }
}
