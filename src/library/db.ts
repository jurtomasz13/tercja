import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SessionRecord } from '../progress/sessions';
import type { Settings } from '../settings/settings.svelte';
import type { SongRecord } from './songs';
import type { SourceRecord } from './sources';

export interface TercjaDb extends DBSchema {
  songs: { key: string; value: SongRecord };
  sessions: { key: number; value: SessionRecord; indexes: { bySong: string } };
  sources: { key: string; value: SourceRecord };
  settings: { key: string; value: Settings };
}

export type StoreName = 'songs' | 'sessions' | 'sources' | 'settings';
export const STORE_NAMES: readonly StoreName[] = ['songs', 'sessions', 'sources', 'settings'];

const DB_NAME = 'tercja';
const DB_VERSION = 1;

let connection: Promise<IDBPDatabase<TercjaDb>> | null = null;

export function db(): Promise<IDBPDatabase<TercjaDb>> {
  connection ??= openDB<TercjaDb>(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion >= 1) return;
      database.createObjectStore('songs', { keyPath: 'id' });
      const sessions = database.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
      sessions.createIndex('bySong', 'songId');
      database.createObjectStore('sources', { keyPath: 'url' });
      database.createObjectStore('settings');
    },
  });
  return connection;
}
