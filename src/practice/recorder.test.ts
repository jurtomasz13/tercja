import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { click, playNote } from '../audio/piano.svelte';
import { emitKey } from '../midi/keyInput';
import { settings } from '../settings/settings.svelte';
import { Recorder } from './recorder.svelte';

vi.mock('../audio/piano.svelte', () => ({
  click: vi.fn(),
  playNote: vi.fn(),
  startAudio: vi.fn(),
  stopAllNotes: vi.fn(),
  outputLatencyMs: () => 0,
}));

const press = (pitch: number) => emitKey({ type: 'on', pitch, velocity: 0.5, time: performance.now(), source: 'piano' });
const release = (pitch: number) => emitKey({ type: 'off', pitch, time: performance.now(), source: 'piano' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
  vi.mocked(click).mockClear();
  vi.mocked(playNote).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  settings.latencyMs = 0;
});

// 120 BPM in 4/4: a beat lasts 0.5 s, so the count-in bar takes 2 s after a 0.3 s start delay.
describe('Recorder', () => {
  it('counts in one bar and records a key heard on the first downbeat at time 0, minus the piano latency', () => {
    settings.latencyMs = 50;
    const recorder = new Recorder();
    recorder.start({ bpm: 120, timeSignature: [4, 4], metronome: true }, []);
    expect(recorder.phase).toBe('countIn');

    vi.advanceTimersByTime(2350);
    press(72);
    vi.advanceTimersByTime(500);
    release(72);

    expect(recorder.phase).toBe('recording');
    expect(recorder.stop()).toEqual({ notes: [{ pitch: 72, start: 0, duration: 0.5, velocity: 0.5 }], pedal: [] });
    expect(vi.mocked(click).mock.calls.slice(0, 5).map(([accent]) => accent)).toEqual([true, false, false, false, true]);
  });

  it('without the metronome starts the clock at the first key and plays no clicks', () => {
    const recorder = new Recorder();
    recorder.start({ bpm: 90, timeSignature: [3, 4], metronome: false }, []);
    vi.advanceTimersByTime(4000);
    press(60);
    vi.advanceTimersByTime(250);
    press(64);
    vi.advanceTimersByTime(250);

    expect(recorder.stop().notes.map((note) => [note.pitch, note.start, note.duration])).toEqual([
      [60, 0, 0.5],
      [64, 0.25, 0.25],
    ]);
    expect(click).not.toHaveBeenCalled();
  });

  it('plays the other hand in the background, counted in even without the metronome', () => {
    const recorder = new Recorder();
    const left = { pitch: 48, start: 0, duration: 1, velocity: 0.7, hand: 'left' as const };
    recorder.start({ bpm: 120, timeSignature: [4, 4], metronome: false }, [left]);
    vi.advanceTimersByTime(2200);

    // The downbeat sounds at 2300 ms; the tick at 2150 ms is the first one that sees it within the look-ahead.
    expect(playNote).toHaveBeenCalledWith(48, 0.7, 1, expect.closeTo(0.15, 2));
    expect(vi.mocked(click).mock.calls.length).toBe(4);
    recorder.stop();
  });
});
