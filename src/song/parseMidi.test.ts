import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { AppError } from '../shared/appError';
import { parseMidi } from './parseMidi';

function waltz(): Midi {
  const midi = new Midi();
  midi.header.setTempo(90);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [3, 4] });
  midi.header.update();
  return midi;
}

describe('parseMidi', () => {
  it('gives each of two tracks one hand, the higher track to the right hand', () => {
    const midi = waltz();
    const bass = midi.addTrack();
    bass.addNote({ midi: 43, ticks: 0, durationTicks: 1440 });
    bass.addNote({ midi: 62, ticks: 1440, durationTicks: 480 });
    const melody = midi.addTrack();
    melody.addNote({ midi: 74, ticks: 0, durationTicks: 480 });
    melody.addNote({ midi: 67, ticks: 480, durationTicks: 480 });

    const song = parseMidi(midi.toArray(), 'Menuet');

    expect(song.notes.map((note) => [note.pitch, note.hand])).toEqual([
      [43, 'left'],
      [74, 'right'],
      [67, 'right'],
      [62, 'left'],
    ]);
  });

  it('takes the hand from the track name, also for a file with one hand only', () => {
    const midi = waltz();
    const left = midi.addTrack();
    left.name = 'Left Hand';
    left.addNote({ midi: 43, ticks: 0, durationTicks: 480 });
    left.addNote({ midi: 64, ticks: 480, durationTicks: 480 });

    expect(parseMidi(midi.toArray(), 'Lewa').notes.map((note) => note.hand)).toEqual(['left', 'left']);

    const both = waltz();
    const prawa = both.addTrack();
    prawa.name = 'Prawa ręka';
    prawa.addNote({ midi: 55, ticks: 0, durationTicks: 480 });
    const lewa = both.addTrack();
    lewa.name = 'Lewa ręka';
    lewa.addNote({ midi: 67, ticks: 0, durationTicks: 480 });

    expect(parseMidi(both.toArray(), 'Skrzyżowane').notes.map((note) => [note.pitch, note.hand])).toEqual([
      [55, 'right'],
      [67, 'left'],
    ]);
  });

  it('splits a single track at middle C and skips drum notes', () => {
    const midi = waltz();
    const piano = midi.addTrack();
    piano.addNote({ midi: 59, ticks: 0, durationTicks: 480 });
    piano.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
    const drums = midi.addTrack();
    drums.channel = 9;
    drums.addNote({ midi: 36, ticks: 0, durationTicks: 120 });

    const song = parseMidi(midi.toArray(), 'Test');

    expect(song.notes.map((note) => [note.pitch, note.hand])).toEqual([
      [59, 'left'],
      [60, 'right'],
    ]);
  });

  it('builds measures and beats from the time signature and tempo', () => {
    const midi = waltz();
    const piano = midi.addTrack();
    piano.addNote({ midi: 67, ticks: 0, durationTicks: 480 });
    piano.addNote({ midi: 69, ticks: 1440, durationTicks: 1440 });

    const song = parseMidi(midi.toArray(), 'Test');

    // At 90 BPM a quarter note lasts 2/3 s, so a 3/4 measure lasts 2 s
    // (MIDI stores tempo in whole microseconds, hence the rounding).
    expect(song.measureStarts).toHaveLength(2);
    expect(song.measureStarts[1]).toBeCloseTo(2, 4);
    expect(song.beats.map((beat) => beat.downbeat)).toEqual([true, false, false, true, false, false]);
    expect(song.beats[1]!.time).toBeCloseTo(2 / 3);
    expect(song.notes[1]!.measure).toBe(1);
    expect(song.durationSec).toBeCloseTo(4);
    expect(song.bpm).toBe(90);
  });

  it('rejects files that are not MIDI or have nothing to play', () => {
    expect(() => parseMidi(new TextEncoder().encode('not midi'), 'Zły')).toThrow(AppError);
    expect(() => parseMidi(waltz().toArray(), 'Pusty')).toThrow('nie zawiera nut');
  });
});
