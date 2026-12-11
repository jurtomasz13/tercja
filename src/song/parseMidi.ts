import { Midi, type Track } from '@tonejs/midi';
import { AppError } from '../shared/appError';
import { HIGHEST_PITCH, LOWEST_PITCH, measureAt, type Beat, type Hand, type Song, type SongNote } from './song';

/** General MIDI reserves channel 10 (index 9) for drums, which cannot be played on a piano. */
const DRUM_CHANNEL = 9;
/** Middle C. In files without a separate track per hand, lower notes go to the left hand. */
const HAND_SPLIT_PITCH = 60;
const DEFAULT_BPM = 120;
const RIGHT_HAND_NAME = /\b(right|rh|prawa)\b/i;
const LEFT_HAND_NAME = /\b(left|lh|lewa)\b/i;

export function handByPitch(pitch: number): Hand {
  return pitch < HAND_SPLIT_PITCH ? 'left' : 'right';
}

function namedHand(track: Track): Hand | null {
  if (RIGHT_HAND_NAME.test(track.name)) return 'right';
  if (LEFT_HAND_NAME.test(track.name)) return 'left';
  return null;
}

/**
 * Hand rule: when every piano track is named after a hand ("Right Hand", "LH", "Lewa ręka"), the names decide;
 * otherwise a file with exactly two piano tracks has one track per hand (the higher one is the right hand);
 * otherwise every note is assigned by pitch around middle C.
 */
function handAssigner(tracks: Track[]): (track: Track, pitch: number) => Hand {
  const named = tracks.map(namedHand);
  if (named.every((hand) => hand !== null)) return (track) => named[tracks.indexOf(track)]!;
  if (tracks.length === 2) {
    const average = (track: Track) => track.notes.reduce((sum, note) => sum + note.midi, 0) / track.notes.length;
    const right = average(tracks[0]!) >= average(tracks[1]!) ? tracks[0] : tracks[1];
    return (track) => (track === right ? 'right' : 'left');
  }
  return (_track, pitch) => handByPitch(pitch);
}

function readMidi(bytes: ArrayBuffer | Uint8Array): Midi {
  try {
    return new Midi(bytes);
  } catch (error) {
    throw new AppError('To nie jest poprawny plik MIDI albo plik jest uszkodzony.', { cause: error });
  }
}

function buildGrid(midi: Midi, endTicks: number): { measureStarts: number[]; beats: Beat[] } {
  const header = midi.header;
  const signatures = header.timeSignatures.length
    ? [...header.timeSignatures].sort((a, b) => a.ticks - b.ticks)
    : [{ ticks: 0, timeSignature: [4, 4] }];
  const measureStarts: number[] = [];
  const beats: Beat[] = [];
  let tick = 0;
  let signatureIndex = 0;
  while (tick < endTicks || measureStarts.length === 0) {
    while (signatureIndex + 1 < signatures.length && signatures[signatureIndex + 1]!.ticks <= tick) signatureIndex++;
    const [numerator = 4, denominator = 4] = signatures[signatureIndex]!.timeSignature;
    const beatTicks = (header.ppq * 4) / denominator;
    measureStarts.push(header.ticksToSeconds(tick));
    for (let beat = 0; beat < numerator; beat++) {
      beats.push({ time: header.ticksToSeconds(tick + beat * beatTicks), downbeat: beat === 0 });
    }
    tick += numerator * beatTicks;
  }
  return { measureStarts, beats };
}

export function parseMidi(bytes: ArrayBuffer | Uint8Array, title: string): Song {
  const midi = readMidi(bytes);
  const tracks = midi.tracks.filter((track) => track.channel !== DRUM_CHANNEL && track.notes.length > 0);
  if (tracks.length === 0) throw new AppError('Plik MIDI nie zawiera nut, które da się zagrać na pianinie.');

  const handOf = handAssigner(tracks);
  const rawNotes = tracks.flatMap((track) =>
    track.notes
      .filter((note) => note.midi >= LOWEST_PITCH && note.midi <= HIGHEST_PITCH)
      .map((note) => ({
        pitch: note.midi,
        start: note.time,
        duration: note.duration,
        velocity: note.velocity,
        hand: handOf(track, note.midi),
        endTicks: note.ticks + note.durationTicks,
      })),
  );
  if (rawNotes.length === 0) throw new AppError('Nuty w pliku MIDI są poza zakresem 88 klawiszy pianina.');
  rawNotes.sort((a, b) => a.start - b.start || a.pitch - b.pitch);

  const endTicks = Math.max(...rawNotes.map((note) => note.endTicks));
  const { measureStarts, beats } = buildGrid(midi, endTicks);
  const notes: SongNote[] = rawNotes.map(({ endTicks: _endTicks, ...note }, index) => ({
    ...note,
    index,
    measure: measureAt(measureStarts, note.start),
  }));

  return {
    title,
    notes,
    measureStarts,
    beats,
    durationSec: Math.max(...notes.map((note) => note.start + note.duration)),
    // MIDI stores tempo in whole microseconds per beat, so 90 BPM reads back as 90.00009.
    bpm: Math.round((midi.header.tempos[0]?.bpm ?? DEFAULT_BPM) * 10) / 10,
  };
}
