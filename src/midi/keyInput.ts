import type { KeyMessage } from './midiMessage';

export type KeySource = 'piano' | 'screen';

/** A key message with the moment it happened (`performance.now()` milliseconds) and where it came from. */
export type KeyEvent = KeyMessage & { time: number; source: KeySource };

type Listener = (event: KeyEvent) => void;

const listeners = new Set<Listener>();

/** Keys held right now: pitch → velocity (0..1). Read by the keyboard drawing every frame. */
export const heldKeys = new Map<number, number>();

export const pedal = { down: false };

/** The single entry point for keys, from the piano and from the on-screen keyboard. */
export function emitKey(event: KeyEvent): void {
  if (event.type === 'on') heldKeys.set(event.pitch, event.velocity);
  else if (event.type === 'off') heldKeys.delete(event.pitch);
  else pedal.down = event.on;
  for (const listener of listeners) listener(event);
}

export function onKey(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
