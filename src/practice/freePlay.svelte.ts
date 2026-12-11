import { onKey, type KeyEvent } from '../midi/keyInput';
import { SessionWriter } from '../progress/sessions';
import { reportError } from '../ui/errors.svelte';

/** Pauses longer than this between keys do not count as practice time. */
const MAX_PAUSE_MS = 5000;

/** Free play: counts practice time and keeps it in the history. */
export class FreePlay {
  private activeMs = 0;
  private lastKeyAt: number | null = null;
  private readonly startedAt = Date.now();
  private readonly stopListening = onKey((event) => this.handleKey(event));
  private readonly writer = new SessionWriter();

  constructor() {
    document.addEventListener('visibilitychange', this.handleVisibility);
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
  }
}
