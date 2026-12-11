import { Midi } from '@tonejs/midi';
import { handByPitch } from './parseMidi';
import type { Hand } from './song';

/** Which hand a recording pass captures; "both" splits the notes at middle C. */
export type PassHands = Hand | 'both';
/** Grid steps per quarter note: 1 quarters, 2 eighths, 4 sixteenths; 0 keeps the played timing. */
export type Grid = 0 | 1 | 2 | 4;

/** Times in seconds from the first downbeat after the count-in; notes played during the count-in are negative. */
export interface RecordedNote {
  pitch: number;
  start: number;
  duration: number;
  /** 0..1 */
  velocity: number;
  hand: Hand;
}

export interface PedalChange {
  time: number;
  down: boolean;
}

/** The played notes as they came from the keys, kept so the grid can be changed later. */
export interface Recording {
  title: string;
  bpm: number;
  timeSignature: [number, number];
  /** False when played without the metronome: bars are only nominal and notes are never moved to the grid. */
  metronome: boolean;
  grid: Grid;
  notes: RecordedNote[];
  pedal: PedalChange[];
}

const MIN_NOTE_SEC = 0.05;
/**
 * A note this much before a downbeat still belongs to the bar that starts there (a thirty-second): less than a
 * sixteenth, so a pickup played as a sixteenth stays in the bar before.
 */
const EARLY_QUARTERS = 0.125;
/** Track names other programs recognise; Tercja reads them back by name too. */
const TRACK_NAMES: Record<Hand, string> = { right: 'Right Hand', left: 'Left Hand' };
const CHANNELS: Record<Hand, number> = { right: 0, left: 1 };
const SUSTAIN_PEDAL = 64;

function quarterSec(bpm: number): number {
  return 60 / bpm;
}

/** Length of one grid step; 0 when notes keep their played timing. */
function gridStep(recording: Recording): number {
  return recording.metronome && recording.grid > 0 ? quarterSec(recording.bpm) / recording.grid : 0;
}

/** The shortest note kept: one grid step, or `MIN_NOTE_SEC` without the grid. */
function shortestNote(recording: Recording): number {
  return gridStep(recording) || MIN_NOTE_SEC;
}

/** One metronome click: the time signature's note value (an eighth in 6/8). */
export function beatSec(recording: Pick<Recording, 'bpm' | 'timeSignature'>): number {
  return quarterSec(recording.bpm) * (4 / recording.timeSignature[1]);
}

export function barSec(recording: Pick<Recording, 'bpm' | 'timeSignature'>): number {
  return beatSec(recording) * recording.timeSignature[0];
}

/**
 * Puts a pass into the recording: its notes replace the notes of the hand it captured (all notes for "both").
 * Its pedal replaces the earlier pedal only when the pedal was pressed in it.
 */
export function addPass(
  recording: Recording,
  hands: PassHands,
  notes: ReadonlyArray<Omit<RecordedNote, 'hand'>>,
  pedal: PedalChange[],
): Recording {
  const handed = notes.map((note) => ({
    ...note,
    hand: hands === 'both' ? handByPitch(note.pitch) : hands,
  }));
  const kept = hands === 'both' ? [] : recording.notes.filter((note) => note.hand !== hands);
  return {
    ...recording,
    notes: [...kept, ...handed].sort((a, b) => a.start - b.start || a.pitch - b.pitch),
    pedal: pedal.length > 0 || hands === 'both' ? pedal : recording.pedal,
  };
}

/** Notes moved to the grid (when the recording has one), each at least one step or `MIN_NOTE_SEC` long. */
export function alignedNotes(recording: Recording): RecordedNote[] {
  const step = gridStep(recording);
  const snap = (time: number) => (step > 0 ? Math.round(time / step) * step : time);
  const aligned = recording.notes.map((note) => {
    const start = snap(note.start);
    const end = Math.max(snap(note.start + note.duration), start + shortestNote(recording));
    return { ...note, start, duration: end - start };
  });
  return withoutOverlaps(aligned, shortestNote(recording));
}

/**
 * The same key in the same hand sounds once at a time: an earlier note ends where the next one starts. Presses
 * closer than the shortest note (two presses the grid put on one step, or a key sending "on" twice) count as one,
 * and the longer note stays.
 */
function withoutOverlaps(notes: RecordedNote[], shortest: number): RecordedNote[] {
  const sorted = [...notes].sort((a, b) => a.start - b.start || b.duration - a.duration);
  const last = new Map<string, RecordedNote>();
  const kept: RecordedNote[] = [];
  for (const note of sorted) {
    const key = `${note.hand}:${note.pitch}`;
    const previous = last.get(key);
    if (previous && note.start - previous.start < shortest - 1e-9) continue;
    if (previous && previous.start + previous.duration > note.start) previous.duration = note.start - previous.start;
    const copy = { ...note };
    last.set(key, copy);
    kept.push(copy);
  }
  return kept.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}

/** The piece as saved: aligned, starting at the bar of its first note, with the pedal state carried to the start. */
export function arrange(recording: Recording): { notes: RecordedNote[]; pedal: PedalChange[] } {
  const notes = alignedNotes(recording);
  if (notes.length === 0) return { notes, pedal: [] };
  const bar = barSec(recording);
  const early = recording.metronome ? quarterSec(recording.bpm) * EARLY_QUARTERS : 0;
  const offset = Math.floor((notes[0]!.start + early) / bar) * bar;
  const shifted = notes.map((note) => {
    const start = Math.max(0, note.start - offset);
    const end = note.start - offset + note.duration;
    return { ...note, start, duration: Math.max(end - start, shortestNote(recording)) };
  });
  const before = recording.pedal.filter((change) => change.time < offset).at(-1);
  const pedal = [
    ...(before?.down ? [{ time: 0, down: true }] : []),
    ...recording.pedal.filter((change) => change.time >= offset).map((change) => ({ ...change, time: change.time - offset })),
  ];
  return { notes: shifted, pedal };
}

/** A standard MIDI file: tempo and metre in the first track, then one named track and channel per hand played. */
export function recordingToMidi(recording: Recording): ArrayBuffer {
  const { notes, pedal } = arrange(recording);
  const midi = new Midi();
  midi.header.name = recording.title;
  midi.header.setTempo(recording.bpm);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: recording.timeSignature });
  midi.header.update();
  for (const hand of ['right', 'left'] as const) {
    const played = notes.filter((note) => note.hand === hand);
    if (played.length === 0) continue;
    const track = midi.addTrack();
    track.name = TRACK_NAMES[hand];
    track.channel = CHANNELS[hand];
    for (const note of played) {
      track.addNote({ midi: note.pitch, time: note.start, duration: note.duration, velocity: note.velocity });
    }
    for (const change of pedal) track.addCC({ number: SUSTAIN_PEDAL, value: change.down ? 1 : 0, time: change.time });
  }
  return midi.toArray().slice().buffer;
}
