import { click, outputLatencyMs, playNote, startAudio, stopAllNotes } from '../audio/piano.svelte';
import { onKey, type KeyEvent } from '../midi/keyInput';
import { barSec, beatSec, type PedalChange, type RecordedNote, type Recording } from '../song/recording';
import { intendedTime } from './latency';

/** Clicks and background notes are handed to the audio clock this far ahead, so a slow frame does not delay them. */
const LOOKAHEAD_SEC = 0.2;
const SCHEDULE_EVERY_MS = 50;
/** Time to get the count-in going after the button press. */
const START_DELAY_SEC = 0.3;

export type PassSetup = Pick<Recording, 'bpm' | 'timeSignature' | 'metronome'>;

export interface Pass {
  notes: Array<Omit<RecordedNote, 'hand'>>;
  pedal: PedalChange[];
}

/**
 * Records one pass of keys on a fixed bar grid. With the metronome, or when another hand plays in the background,
 * one bar is counted in and time 0 is the downbeat after it; without either, time 0 is the first key.
 */
export class Recorder {
  phase: 'idle' | 'countIn' | 'recording' = $state('idle');
  notesPlayed = $state(0);
  /** Bar being played, from 1. */
  bar = $state(1);

  private setup: PassSetup | null = null;
  private background: readonly RecordedNote[] = [];
  /** `performance.now()` when the first downbeat is heard; null until the first key when there is no count-in. */
  private zeroAt: number | null = null;
  private nextBeat = 0;
  private nextBackground = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private stopListening: (() => void) | null = null;
  private open = new Map<number, { start: number; velocity: number }>();
  private notes: Pass['notes'] = [];
  private pedal: PedalChange[] = [];

  start(setup: PassSetup, background: readonly RecordedNote[]): void {
    startAudio();
    this.setup = setup;
    this.background = [...background].sort((a, b) => a.start - b.start);
    this.open.clear();
    this.notes = [];
    this.pedal = [];
    this.notesPlayed = 0;
    this.bar = 1;
    this.nextBackground = 0;
    if (setup.metronome || background.length > 0) {
      this.zeroAt = performance.now() + (START_DELAY_SEC + barSec(setup)) * 1000 + outputLatencyMs();
      this.nextBeat = -setup.timeSignature[0];
      this.phase = 'countIn';
    } else {
      this.zeroAt = null;
      this.phase = 'recording';
    }
    this.stopListening = onKey((event) => this.handleKey(event));
    this.timer = setInterval(this.schedule, SCHEDULE_EVERY_MS);
    this.schedule();
  }

  stop(): Pass {
    clearInterval(this.timer);
    this.stopListening?.();
    this.stopListening = null;
    stopAllNotes();
    const now = this.secondsAt(performance.now());
    for (const pitch of [...this.open.keys()]) this.close(pitch, now);
    this.phase = 'idle';
    return { notes: this.notes, pedal: this.pedal };
  }

  private secondsAt(time: number): number {
    return this.zeroAt === null ? 0 : (time - this.zeroAt) / 1000;
  }

  private delayUntil(seconds: number): number {
    return Math.max(0, (this.zeroAt! + seconds * 1000 - outputLatencyMs() - performance.now()) / 1000);
  }

  private schedule = (): void => {
    if (this.zeroAt === null || !this.setup) return;
    const now = this.secondsAt(performance.now());
    if (this.phase === 'countIn' && now >= 0) this.phase = 'recording';
    this.bar = Math.max(1, Math.floor(now / barSec(this.setup)) + 1);
    const horizon = now + LOOKAHEAD_SEC;
    const beat = beatSec(this.setup);
    const beatsPerBar = this.setup.timeSignature[0];
    for (; this.nextBeat * beat < horizon; this.nextBeat++) {
      if (this.nextBeat < 0 || this.setup.metronome) click(this.nextBeat % beatsPerBar === 0, this.delayUntil(this.nextBeat * beat));
    }
    for (; this.nextBackground < this.background.length; this.nextBackground++) {
      const note = this.background[this.nextBackground]!;
      if (note.start >= horizon) break;
      playNote(note.pitch, note.velocity, note.duration, this.delayUntil(note.start));
    }
  };

  private handleKey(event: KeyEvent): void {
    const time = intendedTime(event);
    if (this.zeroAt === null) {
      if (event.type !== 'on') return;
      this.zeroAt = time;
    }
    const at = this.secondsAt(time);
    if (event.type === 'sustain') {
      this.pedal.push({ time: at, down: event.on });
      return;
    }
    this.close(event.pitch, at);
    if (event.type === 'on') {
      this.open.set(event.pitch, { start: at, velocity: event.velocity });
      this.notesPlayed++;
    }
  }

  private close(pitch: number, end: number): void {
    const started = this.open.get(pitch);
    if (!started) return;
    this.open.delete(pitch);
    this.notes.push({ pitch, start: started.start, duration: Math.max(0, end - started.start), velocity: started.velocity });
  }
}
