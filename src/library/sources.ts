import { AppError } from '../shared/appError';
import { COMMONS_NAME, COMMONS_URL, downloadCommonsMidi, searchCommons } from './commonsClient';
import { db } from './db';
import { downloadSongMidi, fetchSourceInfo, normalizeSourceUrl, searchSource, type SearchPage } from './sourceClient';

export interface SourceRecord {
  url: string;
  name: string;
  addedAt: number;
}

export async function listSources(): Promise<SourceRecord[]> {
  const sources = await (await db()).getAll('sources');
  return sources.sort((a, b) => a.addedAt - b.addedAt);
}

/** Checks that the source answers according to the protocol before saving it. */
export async function addSource(address: string): Promise<SourceRecord> {
  const url = normalizeSourceUrl(address);
  const database = await db();
  if (await database.get('sources', url)) throw new AppError('To źródło jest już dodane.');
  const info = await fetchSourceInfo(url);
  const record: SourceRecord = { url, name: info.name, addedAt: Date.now() };
  await database.put('sources', record);
  return record;
}

export async function removeSource(url: string): Promise<void> {
  await (await db()).delete('sources', url);
}

/** A place the library search asks for songs; `url` is what a downloaded song keeps as its `sourceUrl`. */
export interface SongCatalog {
  url: string;
  name: string;
  search: (query: string, page: number) => Promise<SearchPage>;
  download: (songId: string) => Promise<ArrayBuffer>;
}

const COMMONS_CATALOG: SongCatalog = {
  url: COMMONS_URL,
  name: COMMONS_NAME,
  search: searchCommons,
  download: downloadCommonsMidi,
};

/** Wikimedia Commons is always searched; the sources the user added come after it. */
export async function listCatalogs(): Promise<SongCatalog[]> {
  const added = (await listSources()).map((source) => ({
    url: source.url,
    name: source.name,
    search: (query: string, page: number) => searchSource(source.url, query, page),
    download: (songId: string) => downloadSongMidi(source.url, songId),
  }));
  return [COMMONS_CATALOG, ...added];
}
