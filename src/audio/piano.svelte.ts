import { CacheStorage, SplendidGrandPiano } from 'smplr';
import { onKey } from '../midi/keyInput';
import { settings } from '../settings/settings.svelte';
import { AppError } from '../shared/appError';
import { reportError } from '../ui/errors.svelte';

type Piano = ReturnType<typeof SplendidGrandPiano>;

export const audio = $state({
  started: false,
  loaded: 0,
  total: 0,
  ready: false,
});

let context: AudioContext | null = null;
let piano: Piano | null = null;
const heldVoices = new Map<number, () => void>();

/** Browsers allow sound only after a click or key press, so this runs from the first user gesture. */
export function startAudio(): void {
  if (!context) {
    context = new AudioContext({ latencyHint: 'interactive' });
    piano = SplendidGrandPiano(context, {
      storage: CacheStorage(),
      volume: Math.round(settings.volume * 127),
      onLoadProgress: ({ loaded, total }) => {
        audio.loaded = loaded;
        audio.total = total;
      },
    });
    audio.started = true;
    piano.ready.then(
      () => (audio.ready = true),
      (error: unknown) => reportError(new AppError('Nie udało się pobrać dźwięku fortepianu. Sprawdź internet i odśwież stronę.', { cause: error })),
    );
  }
  if (context.state === 'suspended') {
    context.resume().catch((error: unknown) => reportError(new AppError('Przeglądarka nie włączyła dźwięku. Kliknij gdziekolwiek na stronie.', { cause: error })));
  }
}

export function setVolume(volume: number): void {
  if (piano) piano.output.volume = Math.round(volume * 127);
}

/** Plays a note `delaySec` from now. */
export function playNote(pitch: number, velocity: number, durationSec: number, delaySec = 0): void {
  if (!context || !piano) return;
  piano.start({ note: pitch, velocity: Math.round(velocity * 127), duration: durationSec, time: context.currentTime + delaySec });
}

export function stopAllNotes(): void {
  piano?.stop();
  heldVoices.clear();
}

function keyDown(pitch: number, velocity: number): void {
  if (!piano) return;
  heldVoices.get(pitch)?.();
  heldVoices.set(pitch, piano.start({ note: pitch, velocity: Math.max(1, Math.round(velocity * 127)) }));
}

function keyUp(pitch: number): void {
  heldVoices.get(pitch)?.();
  heldVoices.delete(pitch);
}

/** Time between scheduling a sound and hearing it, as reported by the browser. */
export function outputLatencyMs(): number {
  return context ? (context.outputLatency || context.baseLatency) * 1000 : 0;
}

/** Short metronome tick, `delaySec` from now; the first beat of a measure sounds higher. */
export function click(accent: boolean, delaySec = 0): void {
  if (!context) return;
  const at = context.currentTime + delaySec;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = accent ? 1760 : 1175;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.5 * settings.volume + 0.01, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.07);
}

/**
 * Keys from the on-screen keyboard always sound. Keys from the instrument sound only when the player
 * turned that on, because a digital piano plays through its own speakers.
 */
export function connectKeySound(): () => void {
  return onKey((event) => {
    if (event.source === 'piano' && !settings.keySound) return;
    if (event.type === 'on') keyDown(event.pitch, event.velocity);
    else if (event.type === 'off') keyUp(event.pitch);
    else piano?.setCC(64, event.on ? 127 : 0);
  });
}
