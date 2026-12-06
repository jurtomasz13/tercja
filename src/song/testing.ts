import { measureAt, type Hand, type Song } from './song';

/** Test data: builds a song in 4/4 at 120 BPM (one measure = 2 s) from [pitch, start, duration, hand] tuples. */
export function makeSong(notes: Array<[pitch: number, start: number, duration: number, hand: Hand]>): Song {
  const durationSec = Math.max(...notes.map(([, start, duration]) => start + duration));
  const measureStarts = Array.from({ length: Math.ceil(durationSec / 2) || 1 }, (_, i) => i * 2);
  const beats = Array.from({ length: measureStarts.length * 4 }, (_, i) => ({ time: i * 0.5, downbeat: i % 4 === 0 }));
  return {
    title: 'Test',
    bpm: 120,
    durationSec,
    measureStarts,
    beats,
    notes: notes.map(([pitch, start, duration, hand], index) => ({
      index,
      pitch,
      start,
      duration,
      velocity: 0.8,
      hand,
      measure: measureAt(measureStarts, start),
    })),
  };
}
