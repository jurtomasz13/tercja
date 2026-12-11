import { Midi } from '@tonejs/midi';
import { onKey, type KeyEvent } from '../midi/keyInput';
import { SessionWriter } from '../progress/sessions';
import { reportError } from '../ui/errors.svelte';

/** Pauses longer than this between keys do not count as practice time. */
const MAX_PAUSE_MS = 5000;

/** Free play: counts practice time and records the player's keys into a MIDI file on request. */
export class FreePlay {
  recording = $state(false);
  recordedNotes = $state(0);

  private activeMs = 0;
  private lastKeyAt: number | null = null;
  private readonly startedAt = Date.now();
  private events: KeyEvent[] = [];
  private readonly stopListening = onKey((event) => this.handleKey(event));
  private readonly writer = new SessionWriter();

  constructor() {
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  startRecording(): void {
    this.events = [];
    this.recordedNotes = 0;
    this.recording = true;
  }

  /** Returns the recording as MIDI bytes, or null when no key was played. */
  stopRecording(): ArrayBuffer | null {
    this.recording = false;
    const presses = this.events.filter((event) => event.type === 'on');
    if (presses.length === 0) return null;
    const midi = new Midi();
    const track = midi.addTrack();
    const begin = presses[0]!.time;
    const open = new Map<number, { time: number; velocity: number }>();
    const close = (pitch: number, time: number) => {
      const start = open.get(pitch);
      if (!start) return;
      open.delete(pitch);
      track.addNote({ midi: pitch, time: (start.time - begin) / 1000, duration: Math.max(0.05, (time - start.time) / 1000), velocity: start.velocity });
    };
    for (const event of this.events) {
      if (event.type === 'on') {
        close(event.pitch, event.time);
        open.set(event.pitch, { time: event.time, velocity: event.velocity });
      } else if (event.type === 'off') {
        close(event.pitch, event.time);
      } else {
        track.addCC({ number: 64, value: event.on ? 1 : 0, time: Math.max(0, (event.time - begin) / 1000) });
      }
    }
    const end = this.events[this.events.length - 1]!.time;
    for (const pitch of [...open.keys()]) close(pitch, end);
    return midi.toArray().slice().buffer;
  }

  dispose(): void {
    this.stopListening();
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.saveSession();
  }

  private handleVisibility = (): void => {
    if (document.visibilityState === 'hidden') this.saveSession();
  };

  /** Saves the practice time in the history; called again later, it updates the same entry. */
  private saveSession(): void {
    this.writer.save(
      {
        songId: null,
        songTitle: 'Wolna gra',
        startedAt: this.startedAt,
        practiceSec: Math.round(this.activeMs / 1000),
        mode: 'free',
        hands: 'both',
        speed: 1,
        hits: 0,
        misses: 0,
        wrong: 0,
        timingCredit: null,
        hesitations: null,
        finished: true,
        troubleMeasures: null,
      },
      reportError,
    );
  }

  private handleKey(event: KeyEvent): void {
    if (this.lastKeyAt !== null) this.activeMs += Math.min(MAX_PAUSE_MS, event.time - this.lastKeyAt);
    this.lastKeyAt = event.time;
    if (!this.recording) return;
    this.events.push(event);
    if (event.type === 'on') this.recordedNotes++;
  }
}
