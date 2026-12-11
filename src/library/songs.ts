import { AppError } from '../shared/appError';
import { settings, updateSettings } from '../settings/settings.svelte';
import { parseMidi } from '../song/parseMidi';
import type { Recording } from '../song/recording';
import type { Song } from '../song/song';
import { db } from './db';
import { MAX_MIDI_BYTES, type SongSummary } from './sourceClient';

export type SongOrigin =
  | { kind: 'builtin'; key: string }
  | { kind: 'file'; fileName: string }
  | { kind: 'source'; sourceUrl: string; remoteId: string }
  /** `original` keeps the notes as played, so the grid can be changed later; recordings saved before it lack it. */
  | { kind: 'recording'; original?: Recording };

export interface SongRecord {
  id: string;
  title: string;
  composer: string | null;
  difficulty: number | null;
  license: string | null;
  durationSec: number;
  noteCount: number;
  origin: SongOrigin;
  midi: ArrayBuffer;
  addedAt: number;
  favorite: boolean;
}

export interface NewSong {
  title: string;
  composer?: string | null;
  difficulty?: number | null;
  license?: string | null;
  origin: SongOrigin;
  midi: ArrayBuffer;
}

/** Entry of `public/songs/catalog.json`, the list of songs shipped with the app. */
export type CatalogEntry = SongSummary & { file: string };

export async function addSong(input: NewSong): Promise<SongRecord> {
  if (input.midi.byteLength > MAX_MIDI_BYTES) {
    throw new AppError(
      `Plik "${input.title}" ma ponad ${MAX_MIDI_BYTES / 1024 / 1024} MB. Pliki MIDI z utworami na pianino są dużo mniejsze.`,
    );
  }
  const song = parseMidi(input.midi, input.title);
  const record: SongRecord = {
    id: crypto.randomUUID(),
    title: input.title,
    composer: input.composer ?? null,
    difficulty: input.difficulty ?? null,
    license: input.license ?? null,
    durationSec: song.durationSec,
    noteCount: song.notes.length,
    origin: input.origin,
    midi: input.midi,
    addedAt: Date.now(),
    favorite: false,
  };
  await (await db()).put('songs', record);
  return record;
}

export async function listSongs(): Promise<SongRecord[]> {
  return (await db()).getAll('songs');
}

export async function getSong(id: string): Promise<SongRecord> {
  const record = await (await db()).get('songs', id);
  if (!record) throw new AppError('Tego utworu nie ma już w bibliotece.');
  return record;
}

export function loadSong(record: SongRecord): Song {
  return parseMidi(record.midi, record.title);
}

export async function setFavorite(id: string, favorite: boolean): Promise<void> {
  const record = await getSong(id);
  await (await db()).put('songs', { ...record, favorite });
}

export async function deleteSong(id: string): Promise<void> {
  await (await db()).delete('songs', id);
}

export async function importMidiFile(file: File): Promise<SongRecord> {
  const title = file.name.replace(/\.midi?$/i, '');
  return addSong({ title, origin: { kind: 'file', fileName: file.name }, midi: await file.arrayBuffer() });
}

/** Adds catalog songs that were never added before; songs the user deleted do not come back. */
export async function seedBuiltinSongs(): Promise<void> {
  const base = import.meta.env.BASE_URL;
  const response = await fetch(`${base}songs/catalog.json`);
  if (!response.ok) throw new AppError(`Nie udało się wczytać listy utworów wbudowanych (błąd ${response.status}).`);
  const catalog = (await response.json()) as { songs: CatalogEntry[] };
  const missing = catalog.songs.filter((entry) => !settings.seededBuiltins.includes(entry.id));
  for (const entry of missing) {
    const file = await fetch(`${base}songs/${entry.file}`);
    if (!file.ok) throw new AppError(`Nie udało się wczytać utworu "${entry.title}" (błąd ${file.status}).`);
    await addSong({
      title: entry.title,
      composer: entry.composer,
      difficulty: entry.difficulty,
      license: entry.license,
      origin: { kind: 'builtin', key: entry.id },
      midi: await file.arrayBuffer(),
    });
  }
  if (missing.length > 0) {
    await updateSettings({ seededBuiltins: [...settings.seededBuiltins, ...missing.map((entry) => entry.id)] });
  }
}
