export type KeyMessage =
  | { type: 'on'; pitch: number; velocity: number }
  | { type: 'off'; pitch: number }
  | { type: 'sustain'; on: boolean };

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const CONTROL_CHANGE = 0xb0;
const SUSTAIN_PEDAL = 64;

/** Reads the messages a piano sends while playing; everything else (clock, sysex, other controllers) is null. */
export function readMidiMessage(data: Uint8Array): KeyMessage | null {
  const [status = 0, first = 0, second = 0] = data;
  const kind = status & 0xf0;
  if (kind === NOTE_ON && second > 0) return { type: 'on', pitch: first, velocity: second / 127 };
  // Many keyboards, Yamaha's included, send "note on" with velocity 0 instead of "note off".
  if (kind === NOTE_OFF || kind === NOTE_ON) return { type: 'off', pitch: first };
  if (kind === CONTROL_CHANGE && first === SUSTAIN_PEDAL) return { type: 'sustain', on: second >= 64 };
  return null;
}
