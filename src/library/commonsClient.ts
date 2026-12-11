import { AppError } from '../shared/appError';
import { FormatError, isRecord, request, requestJson, type Json, type SearchPage, type SongSummary } from './sourceClient';

/** Wikimedia Commons holds thousands of MIDI files and its API allows calls from any web page (`origin=*`). */
export const COMMONS_URL = 'https://commons.wikimedia.org';
export const COMMONS_NAME = 'Wikimedia Commons';
const PAGE_SIZE = 20;
const PUBLIC_DOMAIN = 'Public domain';

function apiPath(params: Record<string, string>): string {
  const query = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params });
  return `/w/api.php?${query}`;
}

/** The API answers its own errors with status 200 and an `error` object. */
function queryOf(json: unknown): Json {
  if (!isRecord(json)) throw new FormatError('odpowiedź nie jest obiektem JSON');
  if (isRecord(json.error)) throw new AppError(`${COMMONS_NAME} odrzuciło zapytanie: ${String(json.error.info)}`);
  if (!isRecord(json.query)) throw new FormatError('brak pola "query"');
  return json.query;
}

/** A search with no hits has no `pages` at all. */
function filePages(query: Json): Json[] {
  const pages = query.pages ?? [];
  if (!Array.isArray(pages)) throw new FormatError('pole "pages" musi być listą');
  return pages.filter(isRecord);
}

function imageInfo(page: Json): Json {
  const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : undefined;
  if (!isRecord(info)) throw new FormatError(`brak opisu pliku ${String(page.title)}`);
  return info;
}

function licenseOf(info: Json): string | null {
  const metadata = isRecord(info.extmetadata) ? info.extmetadata : {};
  const license = isRecord(metadata.LicenseShortName) ? metadata.LicenseShortName.value : undefined;
  if (typeof license !== 'string') return null;
  return license === PUBLIC_DOMAIN ? 'public-domain' : license;
}

function readSong(page: Json): SongSummary {
  if (typeof page.pageid !== 'number' || typeof page.title !== 'string') {
    throw new FormatError('wynik bez numeru albo nazwy pliku');
  }
  const info = imageInfo(page);
  return {
    id: String(page.pageid),
    title: page.title.replace(/^File:/, '').replace(/\.midi?$/i, ''),
    composer: null,
    difficulty: null,
    durationSec: typeof info.duration === 'number' ? info.duration : null,
    tags: [],
    license: licenseOf(info),
  };
}

function readSearchPage(json: unknown, page: number): SearchPage {
  const query = queryOf(json);
  const total = isRecord(query.searchinfo) ? query.searchinfo.totalhits : undefined;
  if (typeof total !== 'number') throw new FormatError('brak liczby wyników');
  // Pages come keyed by id; `index` keeps the search ranking.
  const items = filePages(query)
    .sort((a, b) => Number(a.index) - Number(b.index))
    .map(readSong);
  return { items, page, pageSize: PAGE_SIZE, total };
}

export function searchCommons(query: string, page = 1): Promise<SearchPage> {
  const path = apiPath({
    generator: 'search',
    gsrsearch: `filemime:audio/midi ${query}`,
    gsrnamespace: '6',
    gsrlimit: String(PAGE_SIZE),
    gsroffset: String((page - 1) * PAGE_SIZE),
    gsrinfo: 'totalhits',
    prop: 'imageinfo',
    iiprop: 'size|extmetadata',
    iiextmetadatafilter: 'LicenseShortName',
  });
  return requestJson(COMMONS_URL, path, (json) => readSearchPage(json, page));
}

export async function downloadCommonsMidi(songId: string): Promise<ArrayBuffer> {
  const path = apiPath({ pageids: songId, prop: 'imageinfo', iiprop: 'url' });
  const fileUrl = await requestJson(COMMONS_URL, path, (json) => {
    const [page] = filePages(queryOf(json));
    if (!page || page.missing) throw new AppError(`Tego pliku nie ma już w ${COMMONS_NAME}.`);
    const url = imageInfo(page).url;
    if (typeof url !== 'string') throw new FormatError('brak adresu pliku');
    return new URL(url);
  });
  const response = await request(fileUrl.origin, `${fileUrl.pathname}${fileUrl.search}`, 'audio/midi');
  return response.arrayBuffer();
}
