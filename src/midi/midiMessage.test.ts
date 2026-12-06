import { describe, expect, it } from 'vitest';
import { readMidiMessage } from './midiMessage';

describe('readMidiMessage', () => {
  it('reads key presses on any channel with velocity scaled to 0..1', () => {
    expect(readMidiMessage(new Uint8Array([0x90, 60, 127]))).toEqual({ type: 'on', pitch: 60, velocity: 1 });
    expect(readMidiMessage(new Uint8Array([0x93, 21, 0]))).toEqual({ type: 'off', pitch: 21 });
    expect(readMidiMessage(new Uint8Array([0x80, 108, 40]))).toEqual({ type: 'off', pitch: 108 });
  });

  it('reads the sustain pedal and ignores other messages', () => {
    expect(readMidiMessage(new Uint8Array([0xb0, 64, 127]))).toEqual({ type: 'sustain', on: true });
    expect(readMidiMessage(new Uint8Array([0xb0, 64, 0]))).toEqual({ type: 'sustain', on: false });
    expect(readMidiMessage(new Uint8Array([0xb0, 7, 100]))).toBeNull();
    expect(readMidiMessage(new Uint8Array([0xfe]))).toBeNull();
  });
});
