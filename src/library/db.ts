import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SessionRecord } from '../progress/sessions';
import { AppError } from '../shared/appError';
import type { Settings } from '../settings/settings.svelte';
import type { Recording } from '../song/recording';
import type { SongRecord } from './songs';
import type { SourceRecord } from './sources';

export interface TercjaDb extends DBSchema {
  songs: { key: string; value: SongRecord };
  sessions: { key: number; value: SessionRecord; indexes: { bySong: string } };
  sources: { key: string; value: SourceRecord };
  settings: { key: string; value: Settings };
  /** A recording not saved to the library yet, kept so a closed tab or locked phone does not lose it. */
  drafts: { key: string; value: Recording };
}

/** Stores the backup covers; an unfinished recording (`drafts`) stays on the device when a backup is loaded. */
export type StoreName = 'songs' | 'sessions' | 'sources' | 'settings';
export const STORE_NAMES: readonly StoreName[] = ['songs', 'sessions', 'sources', 'settings'];

const DB_NAME = 'tercja';
const DB_VERSION = 2;

let connection: Promise<IDBPDatabase<TercjaDb>> | null = null;
/** A newer app version in another tab took over the database; this tab has to be refreshed. */
let replaced = false;

export function db(): Promise<IDBPDatabase<TercjaDb>> {
  if (replaced) return Promise.reject(new AppError('Tercja została zaktualizowana w innej karcie. Odśwież tę stronę.'));
  connection ??= new Promise((resolve, reject) => {
    openDB<TercjaDb>(DB_NAME, DB_VERSION, {
      upgrade,
      // Another tab still runs an older app version on the old database, so the new version cannot start.
      blocked: () => reject(new AppError('Tercja jest otwarta w innej karcie. Zamknij pozostałe karty z Tercją i odśwież tę stronę.')),
      // A newer app version in another tab needs the database: this tab lets go of it.
      blocking: (_current, _next, event) => {
        (event.target as IDBDatabase).close();
        replaced = true;
      },
    }).then(resolve, reject);
  });
  return connection;
}

function upgrade(database: IDBPDatabase<TercjaDb>, oldVersion: number): void {
  if (oldVersion < 1) {
    database.createObjectStore('songs', { keyPath: 'id' });
    const sessions = database.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
    sessions.createIndex('bySong', 'songId');
    database.createObjectStore('sources', { keyPath: 'url' });
    database.createObjectStore('settings');
  }
  if (oldVersion < 2) database.createObjectStore('drafts');
}
