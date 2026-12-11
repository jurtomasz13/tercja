import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { parseMidi } from './parseMidi';
import { addPass, alignedNotes, arrange, recordingToMidi, type Recording } from './recording';

// 120 BPM: a quarter note lasts 0.5 s, an eighth 0.25 s, a 4/4 bar 2 s.
function empty(patch: Partial<Recording> = {}): Recording {
  return { title: 'Moja melodia', bpm: 120, timeSignature: [4, 4], metronome: true, grid: 2, notes: [], pedal: [], ...patch };
}

const note = (pitch: number, start: number, duration: number) => ({ pitch, start, duration, velocity: 0.6 });

describe('addPass', () => {
  it('splits a pass with both hands at middle C', () => {
    const recording = addPass(empty(), 'both', [note(48, 0, 1), note(64, 0.02, 0.4)], []);
    expect(recording.notes.map((n) => [n.pitch, n.hand])).toEqual([
      [48, 'left'],
      [64, 'right'],
    ]);
  });

  it('replaces only the hand played again and keeps the old pedal when the new pass did not use it', () => {
    const first = addPass(empty(), 'both', [note(48, 0, 1), note(64, 0, 0.5)], [{ time: 0, down: true }]);
    const second = addPass(first, 'left', [note(41, 0, 1.9)], []);
    expect(second.notes.map((n) => [n.pitch, n.hand])).toEqual([
      [41, 'left'],
      [64, 'right'],
    ]);
    expect(second.pedal).toEqual([{ time: 0, down: true }]);
  });
});

describe('alignedNotes', () => {
  it('moves uneven playing to the nearest eighth and gives every note at least one step', () => {
    const recording = addPass(empty(), 'right', [note(60, 0.03, 0.2), note(62, 0.27, 0.05), note(64, 0.49, 0.6)], []);
    expect(alignedNotes(recording).map((n) => [n.pitch, n.start, n.duration])).toEqual([
      [60, 0, 0.25],
      [62, 0.25, 0.25],
      [64, 0.5, 0.5],
    ]);
  });

  it('keeps the played timing without the metronome, with the shortest notes lengthened', () => {
    const recording = addPass(empty({ metronome: false }), 'right', [note(60, 0.03, 0.01)], []);
    expect(alignedNotes(recording)).toEqual([{ pitch: 60, start: 0.03, duration: 0.05, velocity: 0.6, hand: 'right' }]);
  });

  it('treats two presses of one key a few milliseconds apart as one note when not aligned', () => {
    const recording = addPass(empty({ grid: 0 }), 'right', [note(60, 0, 0.4), note(60, 0.01, 0.3)], []);
    expect(alignedNotes(recording).map((n) => [n.start, n.duration])).toEqual([[0, 0.4]]);
  });

  it('ends a held key where the same key starts again and drops a double press on one step', () => {
    const recording = addPass(empty(), 'right', [note(60, 0, 1.2), note(60, 0.5, 0.4), note(60, 0.52, 0.1)], []);
    expect(alignedNotes(recording).map((n) => [n.start, n.duration])).toEqual([
      [0, 0.5],
      [0.5, 0.5],
    ]);
  });
});

describe('arrange', () => {
  it('starts the piece at the bar of the first note, also when that bar is the count-in', () => {
    const late = addPass(empty(), 'right', [note(60, 4.02, 0.5)], [{ time: 1, down: true }]);
    expect(arrange(late)).toEqual({
      notes: [{ pitch: 60, start: 0, duration: 0.5, velocity: 0.6, hand: 'right' }],
      pedal: [{ time: 0, down: true }],
    });

    const pickup = addPass(empty(), 'right', [note(67, -0.5, 0.5), note(72, 0, 1)], []);
    expect(arrange(pickup).notes.map((n) => n.start)).toEqual([1.5, 2]);
  });

  it('keeps a sixteenth-note pickup in the count-in bar instead of squashing it onto the downbeat', () => {
    const recording = addPass(empty({ grid: 4 }), 'right', [note(67, -0.13, 0.1), note(72, 0.01, 0.5)], []);
    expect(arrange(recording).notes.map((n) => [n.pitch, n.start, n.duration])).toEqual([
      [67, 1.875, 0.125],
      [72, 2, 0.5],
    ]);
  });

  it('never leaves a note shorter than the minimum after moving it onto the downbeat', () => {
    const recording = addPass(empty({ grid: 0 }), 'right', [note(60, -0.04, 0.05)], []);
    expect(arrange(recording).notes[0]).toMatchObject({ start: 0, duration: 0.05 });
  });

  it('keeps a note pressed a bit before the downbeat in the bar that starts there', () => {
    const recording = addPass(empty({ grid: 0 }), 'right', [note(60, -0.05, 0.5)], []);
    expect(arrange(recording).notes[0]).toMatchObject({ start: 0, duration: 0.45 });
  });
});

describe('recordingToMidi', () => {
  it('writes a file that Tercja reads back with the same hands, tempo and bars', () => {
    const recording = addPass(
      addPass(empty({ timeSignature: [3, 4] }), 'right', [note(72, 0, 0.5), note(74, 1.5, 0.5)], [{ time: 0, down: true }]),
      'left',
      [note(48, 0, 1.5)],
      [],
    );
    const bytes = recordingToMidi(recording);

    const midi = new Midi(bytes);
    expect(midi.tracks.map((track) => [track.name, track.channel])).toEqual([
      ['Right Hand', 0],
      ['Left Hand', 1],
    ]);
    expect(midi.tracks[0]!.controlChanges[64]?.[0]?.value).toBe(1);

    const song = parseMidi(bytes, recording.title);
    expect(song.bpm).toBe(120);
    expect(song.notes.map((n) => [n.pitch, n.hand, n.measure])).toEqual([
      [48, 'left', 0],
      [72, 'right', 0],
      [74, 'right', 1],
    ]);
  });
});
