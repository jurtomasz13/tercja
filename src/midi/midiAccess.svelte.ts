import { BLEMIDIStreamParser, MIDI_CHARACTERISTIC_UUID, MIDI_SERVICE_UUID } from 'web-ble-midi';
import { AppError } from '../shared/appError';
import { reportError } from '../ui/errors.svelte';
import { emitKey } from './keyInput';
import { readMidiMessage } from './midiMessage';

export type MidiStatus = 'unsupported' | 'idle' | 'asking' | 'denied' | 'ready';

export const midi = $state({
  status: ('requestMIDIAccess' in navigator ? 'idle' : 'unsupported') as MidiStatus,
  /** Pianos sending keys right now, over USB and Bluetooth. */
  devices: [] as string[],
  errorMessage: null as string | null,
  bluetoothSupported: 'bluetooth' in navigator,
  bluetoothConnecting: false,
  /** Name of the piano connected over Bluetooth, null when none is. */
  bluetoothPiano: null as string | null,
});

let access: MIDIAccess | null = null;
let usbDevices: string[] = [];
let bluetoothDevice: BluetoothDevice | null = null;

function updateDevices(): void {
  midi.devices = midi.bluetoothPiano ? [...usbDevices, midi.bluetoothPiano] : usbDevices;
}

function handleBytes(data: Uint8Array, time: number): void {
  const message = readMidiMessage(data);
  if (message) emitKey({ ...message, time, source: 'piano' });
}

/** Listens to every connected input, so the player never has to pick a device. */
function attachInputs(): void {
  if (!access) return;
  const names: string[] = [];
  access.inputs.forEach((input) => {
    input.onmidimessage = (event) => {
      if (event.data) handleBytes(event.data, event.timeStamp);
    };
    if (input.state === 'connected') names.push(input.name ?? 'Instrument MIDI');
  });
  usbDevices = names;
  updateDevices();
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

/** The browser shows its own list of nearby Bluetooth MIDI instruments; the player picks the piano there. */
async function chooseBluetoothDevice(): Promise<BluetoothDevice | null> {
  try {
    return await navigator.bluetooth.requestDevice({ filters: [{ services: [MIDI_SERVICE_UUID] }] });
  } catch (error) {
    // Closing the list without picking anything is the player's choice, not a failure. Chrome reports it as
    // NotFoundError "User cancelled the requestDevice() chooser."; the same error name also means "no adapter".
    if (error instanceof DOMException && error.name === 'NotFoundError' && /cancel/i.test(error.message)) return null;
    throw new AppError(
      'Nie udało się wyszukać pianina przez Bluetooth. Sprawdź, czy Bluetooth w tym urządzeniu jest włączony.',
      { cause: error },
    );
  }
}

async function listenToBluetooth(device: BluetoothDevice): Promise<void> {
  const server = await device.gatt?.connect();
  if (!server) throw new Error('This Bluetooth device has no GATT server.');
  const service = await server.getPrimaryService(MIDI_SERVICE_UUID);
  const characteristic = await service.getCharacteristic(MIDI_CHARACTERISTIC_UUID);
  const parser = new BLEMIDIStreamParser(({ message }) => handleBytes(message, performance.now()));
  // Assigned, not added: after a reconnect the browser may hand back the same object, and a second listener would
  // play every key twice.
  characteristic.oncharacteristicvaluechanged = () => {
    if (!characteristic.value) return;
    try {
      parser.push(characteristic.value);
    } catch (error) {
      reportError(new AppError('Pianino wysłało przez Bluetooth dane, których aplikacja nie rozumie.', { cause: error }));
    }
  };
  await characteristic.startNotifications();
}

/**
 * Pairs with a Bluetooth MIDI piano chosen by the player. After the piano disconnects (switched off, out of range),
 * the next call reconnects to the same piano without showing the list again, as long as the page stays open.
 * A piano that cannot be reached is forgotten.
 */
export async function connectBluetooth(): Promise<void> {
  if (!midi.bluetoothSupported || midi.bluetoothConnecting || midi.bluetoothPiano) return;
  midi.bluetoothConnecting = true;
  try {
    const device = bluetoothDevice ?? (await chooseBluetoothDevice());
    if (!device) return;
    try {
      await listenToBluetooth(device);
    } catch (error) {
      device.gatt?.disconnect();
      // Forgotten, so the next attempt shows the list again and the player can pick another device.
      bluetoothDevice = null;
      throw new AppError(
        `Nie udało się połączyć z ${device.name ?? 'pianinem'} przez Bluetooth. Sprawdź, czy pianino jest włączone, ` +
          'jest blisko i nie jest połączone z innym telefonem, tabletem ani komputerem.',
        { cause: error },
      );
    }
    bluetoothDevice = device;
    device.ongattserverdisconnected = () => {
      midi.bluetoothPiano = null;
      updateDevices();
    };
    midi.bluetoothPiano = device.name ?? 'Pianino Bluetooth';
    updateDevices();
  } finally {
    midi.bluetoothConnecting = false;
  }
}
