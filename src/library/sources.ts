import { AppError } from '../shared/appError';
import { db } from './db';
import { fetchSourceInfo, normalizeSourceUrl } from './sourceClient';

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
