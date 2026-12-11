export type Hand = 'left' | 'right';

export const LOWEST_PITCH = 21;
export const HIGHEST_PITCH = 108;

export interface SongNote {
  /** Position in `Song.notes`; stable identifier of the note within one song. */
  index: number;
  pitch: number;
  start: number;
  duration: number;
  /** 0..1 */
  velocity: number;
  hand: Hand;
  measure: number;
}

export interface Beat {
  time: number;
  downbeat: boolean;
}

export interface Song {
  title: string;
  /** Sorted by start, then pitch. */
  notes: SongNote[];
  measureStarts: number[];
  beats: Beat[];
  durationSec: number;
  bpm: number;
}

/** Index of the first item whose time is >= `time` in a list sorted by time. */
export function lowerBound<T>(items: readonly T[], time: number, timeOf: (item: T) => number): number {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (timeOf(items[mid]!) < time) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function measureAt(measureStarts: readonly number[], time: number): number {
  const next = lowerBound(measureStarts, time + 1e-9, (t) => t);
  return Math.max(0, next - 1);
}

/** Length in song seconds of the beat that contains `time`. */
export function beatSecAt(song: Song, time: number): number {
  const { beats } = song;
  const next = Math.min(Math.max(1, lowerBound(beats, time + 1e-9, (beat) => beat.time)), beats.length - 1);
  return beats[next]!.time - beats[next - 1]!.time;
}

export function measureRange(song: Song, measure: number, count: number): { start: number; end: number } {
  const last = song.measureStarts.length - 1;
  const first = Math.min(Math.max(0, measure), last);
  const endIndex = first + count;
  return {
    start: song.measureStarts[first]!,
    end: endIndex <= last ? song.measureStarts[endIndex]! : song.durationSec,
  };
}

export function transposeSong(song: Song, semitones: number): Song {
  if (semitones === 0) return song;
  const notes = song.notes
    .map((note) => ({ ...note, pitch: note.pitch + semitones }))
    .filter((note) => note.pitch >= LOWEST_PITCH && note.pitch <= HIGHEST_PITCH)
    .map((note, index) => ({ ...note, index }));
  return { ...song, notes };
}

export function swapHands(song: Song): Song {
  const notes = song.notes.map((note) => ({ ...note, hand: note.hand === 'left' ? 'right' : 'left' }) as SongNote);
  return { ...song, notes };
}
