import { click, playNote, startAudio, stopAllNotes } from '../audio/piano.svelte';
import { onKey, type KeyEvent } from '../midi/keyInput';
import { SessionWriter } from '../progress/sessions';
import { settings, type PracticePreferences } from '../settings/settings.svelte';
import { lowerBound, measureAt, swapHands, transposeSong, type Song } from '../song/song';
import { reportError } from '../ui/errors.svelte';
import { PracticeEngine, type Loop, type PracticeSummary } from './engine';
import type { ScoreCounts } from './score';

export type Feedback = 'hit' | 'early' | 'late' | 'wrong';

/** Longest frame step; after a hidden tab or a slow frame the song does not jump ahead. */
const MAX_FRAME_SEC = 0.1;

export interface PlayerSetup extends PracticePreferences {
  speed: number;
  transpose: number;
  handsSwapped: boolean;
}

/**
 * Runs one song on screen: moves time, plays the accompaniment and metronome, passes keys to the
 * practice engine and saves the session in the history.
 */
export class Player {
  engine: PracticeEngine = $state.raw()!;
  setup: PlayerSetup = $state()!;
  position = $state(0);
  playing = $state(false);
  countingIn = $state(false);
  /** Keys still to press while the song waits (wait mode); empty otherwise. */
  waitingFor: number[] = $state.raw([]);
  /** Mirrors `engine.loop`: the engine is a plain object, so the screen learns about changes only from here. */
  loop: Loop | null = $state.raw(null);
  counts: ScoreCounts = $state({ hits: 0, misses: 0, wrong: 0 });
  feedback: { kind: Feedback; id: number } | null = $state(null);
  results: PracticeSummary | null = $state(null);

  readonly songId: string;
  readonly baseSong: Song;
  private frame = 0;
  private lastFrameAt = 0;
  private countInTimer: ReturnType<typeof setTimeout> | undefined;
  private activeMs = 0;
  private startedAt = Date.now();
  private readonly writer = new SessionWriter();
  private feedbackId = 0;
  private readonly stopListening: () => void;

  constructor(songId: string, song: Song, setup: PlayerSetup) {
    this.songId = songId;
    this.baseSong = song;
    this.setup = setup;
    this.engine = this.createEngine();
    this.stopListening = onKey((event) => this.handleKey(event));
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  get song(): Song {
    return this.engine.song;
  }

  get measure(): number {
    return measureAt(this.song.measureStarts, this.position);
  }

  /** Changes how the song is practised; the current attempt is saved and a new one starts at the same place. */
  reconfigure(patch: Partial<PlayerSetup>): void {
    const wasPlaying = this.playing;
    this.pause();
    this.saveSession();
    this.setup = { ...this.setup, ...patch };
    const position = this.position;
    const loop = this.engine.loop;
    this.engine = this.createEngine();
    this.engine.seek(position);
    this.engine.setLoop(loop);
    this.restartAttempt();
    if (wasPlaying) this.play();
  }

  setSpeed(speed: number): void {
    this.engine.speed = speed;
    this.setup = { ...this.setup, speed };
  }

  play(): void {
    if (this.playing || this.countingIn) return;
    startAudio();
    if (this.engine.finished) this.restart();
    if (this.setup.countIn && this.setup.mode !== 'listen') this.countIn();
    else this.startFrames();
  }

  pause(): void {
    const wasRunning = this.playing || this.countingIn;
    clearTimeout(this.countInTimer);
    cancelAnimationFrame(this.frame);
    this.countingIn = false;
    this.playing = false;
    stopAllNotes();
    if (wasRunning) this.saveSession();
  }

  seek(position: number): void {
    stopAllNotes();
    this.engine.seek(position);
    this.lastFrameAt = performance.now();
    this.sync();
  }

  setLoop(loop: Loop | null): void {
    this.engine.setLoop(loop);
    this.sync();
  }

  /** Starts the song again from the beginning (or the loop start) as a new attempt. */
  restart(): void {
    this.pause();
    this.saveSession();
    const loop = this.engine.loop;
    this.engine = this.createEngine();
    this.engine.setLoop(loop);
    this.restartAttempt();
  }

  dispose(): void {
    this.pause();
    this.stopListening();
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }

  private createEngine(): PracticeEngine {
    const transposed = transposeSong(this.baseSong, this.setup.transpose);
    const song = this.setup.handsSwapped ? swapHands(transposed) : transposed;
    return new PracticeEngine(song, {
      mode: this.setup.mode,
      hands: this.setup.hands,
      speed: this.setup.speed,
      speedUp: this.setup.speedUp,
      inputLatencySec: settings.latencyMs / 1000,
    });
  }

  private restartAttempt(): void {
    this.results = null;
    this.writer.startNew();
    this.activeMs = 0;
    this.startedAt = Date.now();
    this.sync();
  }

  private countIn(): void {
    const beats = this.song.beats;
    const index = Math.min(Math.max(1, lowerBound(beats, this.position, (beat) => beat.time)), beats.length - 1);
    const beatSec = (beats[index]!.time - beats[index - 1]!.time) / this.engine.speed;
    const measure = this.measure;
    const beatsInMeasure = beats.filter((beat) => measureAt(this.song.measureStarts, beat.time) === measure).length;
    for (let i = 0; i < beatsInMeasure; i++) click(i === 0, i * beatSec);
    this.countingIn = true;
    this.countInTimer = setTimeout(() => {
      this.countingIn = false;
      this.startFrames();
    }, beatsInMeasure * beatSec * 1000);
  }

  private startFrames(): void {
    this.playing = true;
    this.lastFrameAt = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    const dt = Math.min(MAX_FRAME_SEC, Math.max(0, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;
    this.activeMs += dt * 1000;
    const { from, to } = this.engine.advance(dt);
    this.playRange(from, to);
    this.sync();
    if (this.engine.finished) {
      this.finish();
      return;
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private playRange(from: number, to: number): void {
    if (to <= from) return;
    const { notes, beats } = this.song;
    const listen = this.setup.mode === 'listen';
    for (let i = lowerBound(notes, from, (note) => note.start); i < notes.length && notes[i]!.start < to; i++) {
      const note = notes[i]!;
      const audible = listen || (this.engine.isPracticedNote(note) ? this.setup.guideSound : this.setup.accompaniment);
      if (audible) playNote(note.pitch, note.velocity, note.duration / this.engine.speed);
    }
    if (!this.setup.metronome) return;
    for (let i = lowerBound(beats, from, (beat) => beat.time); i < beats.length && beats[i]!.time < to; i++) {
      click(beats[i]!.downbeat);
    }
  }

  private handleKey(event: KeyEvent): void {
    if (event.type !== 'on' || !this.playing) return;
    const latencyMs = event.source === 'piano' ? settings.latencyMs : 0;
    const realOffsetSec = (event.time - latencyMs - this.lastFrameAt) / 1000;
    const result = this.engine.press(event.pitch, this.engine.position + realOffsetSec * this.engine.speed);
    if (result.kind === 'ignored') return;
    if (result.kind === 'wrong') this.showFeedback('wrong');
    else if (result.timing === 'early' || result.timing === 'late') this.showFeedback(result.timing);
    else this.showFeedback('hit');
    this.sync();
  }

  private showFeedback(kind: Feedback): void {
    this.feedback = { kind, id: ++this.feedbackId };
  }

  private sync(): void {
    this.position = this.engine.position;
    const waitingFor = this.engine.waiting ? this.engine.expectedNotes().map((note) => note.pitch) : [];
    if (waitingFor.join() !== this.waitingFor.join()) this.waitingFor = waitingFor;
    this.loop = this.engine.loop;
    this.counts = { ...this.engine.counts };
    if (this.engine.speed !== this.setup.speed) this.setup = { ...this.setup, speed: this.engine.speed };
  }

  private finish(): void {
    this.playing = false;
    this.results = this.engine.summary();
    this.saveSession();
  }

  /** An app sent to the background (phone call, other app, closed tab) pauses and keeps the attempt in the history. */
  private handleVisibility = (): void => {
    if (document.visibilityState === 'hidden') this.pause();
  };

  /** Saves the attempt in the history; called again later, it updates the same entry. */
  private saveSession(): void {
    if (this.setup.mode === 'listen') return;
    const summary = this.engine.summary();
    this.writer.save(
      {
        songId: this.songId,
        songTitle: this.baseSong.title,
        startedAt: this.startedAt,
        practiceSec: Math.round(this.activeMs / 1000),
        mode: this.setup.mode,
        hands: this.setup.hands,
        speed: this.engine.speed,
        hits: summary.hits,
        misses: summary.misses,
        wrong: summary.wrong,
        finished: this.engine.finished,
        weakMeasures: summary.weakMeasures,
      },
      reportError,
    );
  }
}
