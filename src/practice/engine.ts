import { lowerBound, measureAt, type Hand, type Song, type SongNote } from '../song/song';
import { accuracy, type ScoreCounts } from './score';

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

/** Null in wait mode, where timing is not judged. */
export type HitTiming = 'early' | 'onTime' | 'late' | null;

export type PressResult =
  | { kind: 'hit'; note: SongNote; timing: HitTiming }
  | { kind: 'wrong' }
  | { kind: 'ignored' };

export interface PracticeSummary extends ScoreCounts {
  early: number;
  late: number;
  weakMeasures: number[];
}

/** Real seconds a note may be played too early or too late in flow mode and still count. */
const TIMING_WINDOW_SEC = 0.15;
/** Notes of one hand set starting closer than this (song seconds) form one chord to press in wait mode. */
const CHORD_TOLERANCE_SEC = 0.05;
/** In wait mode a key may be pressed this many real seconds before the song reaches its chord. */
const WAIT_EARLY_SEC = 0.3;
/** Hits closer than this (real seconds) to the note are on time; further ones count as early or late. */
const ON_TIME_SEC = 0.06;
export const SPEED_UP_STEP = 0.05;
export const SPEED_UP_MIN_ACCURACY = 0.9;
export const SPEED_UP_LIMIT = 1;
const WEAK_MEASURE_COUNT = 3;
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
  lastPassAccuracy: number | null = null;
  readonly counts: ScoreCounts = { hits: 0, misses: 0, wrong: 0 };

  private readonly inputLatencySec: number;
  private readonly groups: NoteGroup[];
  private readonly states: NoteState[];
  private readonly measureErrors = new Map<number, number>();
  private passCounts: ScoreCounts = { hits: 0, misses: 0, wrong: 0 };
  private early = 0;
  private late = 0;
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
    const window = TIMING_WINDOW_SEC * this.speed;
    const notes: SongNote[] = [];
    for (let i = lowerBound(this.practiced, this.position - window, (n) => n.start); i < this.practiced.length; i++) {
      const note = this.practiced[i]!;
      if (note.start > this.position + window) break;
      if (this.states[note.index] === 'pending') notes.push(note);
    }
    return notes;
  }

  /** Moves the song forward by `realDtSec` real seconds and returns the song time range that passed. */
  advance(realDtSec: number): { from: number; to: number } {
    const from = this.position;
    if (this.finished) return { from, to: from };
    let to = Math.min(from + realDtSec * this.speed, this.song.durationSec);
    this.waiting = false;
    if (this.mode === 'wait') {
      const group = this.groups[this.groupCursor];
      if (group && to >= group.start) {
        to = group.start;
        this.waiting = true;
      }
    }
    if (this.loop && to >= this.loop.end) {
      if (this.mode === 'flow') this.collectMisses(this.loop.end);
      this.completePass();
      this.seek(this.loop.start);
      return { from, to: this.loop.end };
    }
    this.position = to;
    // A key played in time still has to travel from the instrument, so a note is missed only after that delay too.
    if (this.mode === 'flow') this.collectMisses(to - (TIMING_WINDOW_SEC + this.inputLatencySec) * this.speed);
    if (to >= this.song.durationSec && !this.waiting) {
      if (this.mode === 'flow') this.collectMisses(Infinity);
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
  }

  setLoop(loop: Loop | null): void {
    this.loop = loop;
    this.passCounts = { hits: 0, misses: 0, wrong: 0 };
    this.lastPassAccuracy = null;
    if (loop && (this.position < loop.start || this.position >= loop.end)) this.seek(loop.start);
  }

  summary(): PracticeSummary {
    const weakMeasures = [...this.measureErrors]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, WEAK_MEASURE_COUNT)
      .map(([measure]) => measure);
    return { ...this.counts, early: this.early, late: this.late, weakMeasures };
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
      this.groupCursor++;
      this.waiting = false;
    }
    return { kind: 'hit', note, timing: null };
  }

  private pressFlowing(pitch: number, at: number): PressResult {
    const window = TIMING_WINDOW_SEC * this.speed;
    let best: SongNote | null = null;
    for (let i = lowerBound(this.practiced, at - window, (n) => n.start); i < this.practiced.length; i++) {
      const note = this.practiced[i]!;
      if (note.start > at + window) break;
      if (note.pitch !== pitch || this.states[note.index] !== 'pending') continue;
      if (!best || Math.abs(note.start - at) < Math.abs(best.start - at)) best = note;
    }
    if (!best) return this.registerWrong(at);
    this.states[best.index] = 'hit';
    this.tally('hits');
    const offsetSec = (at - best.start) / this.speed;
    const timing: HitTiming = offsetSec < -ON_TIME_SEC ? 'early' : offsetSec > ON_TIME_SEC ? 'late' : 'onTime';
    if (timing === 'early') this.early++;
    if (timing === 'late') this.late++;
    return { kind: 'hit', note: best, timing };
  }

  private registerWrong(at: number): PressResult {
    this.tally('wrong');
    this.addMeasureError(measureAt(this.song.measureStarts, at));
    return { kind: 'wrong' };
  }

  /** Marks as missed every pending note that starts before `limit`. */
  private collectMisses(limit: number): void {
    while (this.missCursor < this.practiced.length && this.practiced[this.missCursor]!.start < limit) {
      const note = this.practiced[this.missCursor]!;
      if (this.states[note.index] === 'pending') {
        this.states[note.index] = 'missed';
        this.tally('misses');
        this.addMeasureError(note.measure);
      }
      this.missCursor++;
    }
  }

  private completePass(): void {
    this.lastPassAccuracy = accuracy(this.passCounts);
    const passed = this.lastPassAccuracy !== null && this.lastPassAccuracy >= SPEED_UP_MIN_ACCURACY;
    if (this.speedUp && passed && this.speed < SPEED_UP_LIMIT) {
      this.speed = Math.min(SPEED_UP_LIMIT, Math.round((this.speed + SPEED_UP_STEP) * 100) / 100);
    }
    this.passCounts = { hits: 0, misses: 0, wrong: 0 };
  }

  private tally(kind: keyof ScoreCounts): void {
    this.counts[kind]++;
    this.passCounts[kind]++;
  }

  private addMeasureError(measure: number): void {
    this.measureErrors.set(measure, (this.measureErrors.get(measure) ?? 0) + 1);
  }
}
