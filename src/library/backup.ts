import type { SessionRecord } from '../progress/sessions';
import { loadSettings, type Settings } from '../settings/settings.svelte';
import { AppError } from '../shared/appError';
import { db, STORE_NAMES } from './db';
import type { SongRecord } from './songs';
import type { SourceRecord } from './sources';

const FORMAT = 'tercja-backup';
const FORMAT_VERSION = 1;

interface Backup {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  songs: Array<Omit<SongRecord, 'midi'> & { midiBase64: string }>;
  sessions: SessionRecord[];
  sources: SourceRecord[];
  settings: Settings | null;
}

function toBase64(bytes: ArrayBuffer): string {
  return new Uint8Array(bytes).toBase64();
}

function fromBase64(text: string): ArrayBuffer {
  return Uint8Array.fromBase64(text).buffer;
}

export async function exportBackup(): Promise<Blob> {
  const database = await db();
  const backup: Backup = {
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    songs: (await database.getAll('songs')).map(({ midi, ...song }) => ({ ...song, midiBase64: toBase64(midi) })),
    sessions: await database.getAll('sessions'),
    sources: await database.getAll('sources'),
    settings: (await database.get('settings', 'settings')) ?? null,
  };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

function readBackup(text: string): Backup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new AppError('Ten plik nie jest kopią zapasową Tercji.', { cause: error });
  }
  const backup = parsed as Partial<Backup>;
  if (backup.format !== FORMAT || !Array.isArray(backup.songs) || !Array.isArray(backup.sessions)) {
    throw new AppError('Ten plik nie jest kopią zapasową Tercji.');
  }
  if (backup.version !== FORMAT_VERSION) {
    throw new AppError(`Kopia ma wersję ${String(backup.version)}, a ta aplikacja czyta wersję ${FORMAT_VERSION}.`);
  }
  return backup as Backup;
}

/** Replaces all data on this device with the backup. */
export async function importBackup(file: File): Promise<void> {
  const backup = readBackup(await file.text());
  const database = await db();
  const transaction = database.transaction(STORE_NAMES, 'readwrite');
  await Promise.all(STORE_NAMES.map((name) => transaction.objectStore(name).clear()));
  for (const { midiBase64, ...song } of backup.songs) {
    await transaction.objectStore('songs').put({ ...song, midi: fromBase64(midiBase64) });
  }
  for (const session of backup.sessions) await transaction.objectStore('sessions').put(session);
  for (const source of backup.sources ?? []) await transaction.objectStore('sources').put(source);
  if (backup.settings) await transaction.objectStore('settings').put(backup.settings, 'settings');
  await transaction.done;
  await loadSettings();
}
