import { emitKey } from './keyInput';
import { readMidiMessage } from './midiMessage';

export type MidiStatus = 'unsupported' | 'idle' | 'asking' | 'denied' | 'ready';

export const midi = $state({
  status: ('requestMIDIAccess' in navigator ? 'idle' : 'unsupported') as MidiStatus,
  devices: [] as string[],
  errorMessage: null as string | null,
});

let access: MIDIAccess | null = null;

function handleMessage(event: MIDIMessageEvent): void {
  if (!event.data) return;
  const message = readMidiMessage(event.data);
  if (message) emitKey({ ...message, time: event.timeStamp, source: 'piano' });
}

/** Listens to every connected input, so the player never has to pick a device. */
function attachInputs(): void {
  if (!access) return;
  const names: string[] = [];
  access.inputs.forEach((input) => {
    input.onmidimessage = handleMessage;
    if (input.state === 'connected') names.push(input.name ?? 'Instrument MIDI');
  });
  midi.devices = names;
}

/** Connects at start-up without asking, but only when the player already allowed MIDI access before. */
export async function connectIfAllowed(): Promise<void> {
  if (midi.status === 'unsupported') return;
  // Browsers that do not know the "midi" permission name reject the query; then the player connects by hand.
  const permission = await navigator.permissions.query({ name: 'midi' as PermissionName }).catch(() => null);
  if (permission?.state === 'granted') await connectMidi();
}

export async function connectMidi(): Promise<void> {
  if (midi.status === 'unsupported' || midi.status === 'asking' || access) return;
  midi.status = 'asking';
  try {
    access = await navigator.requestMIDIAccess();
  } catch (error) {
    midi.status = 'denied';
    midi.errorMessage = error instanceof Error ? error.message : String(error);
    return;
  }
  access.onstatechange = attachInputs;
  attachInputs();
  midi.status = 'ready';
  midi.errorMessage = null;
}
