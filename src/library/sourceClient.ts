import { AppError } from '../shared/appError';
import type { components } from './sourceApi.generated';

export type SourceInfo = components['schemas']['SourceInfo'];
export type SongSummary = components['schemas']['SongSummary'];
export type SearchPage = components['schemas']['SearchPage'];

const SUPPORTED_API_VERSION = 1;
const TIMEOUT_MS = 15_000;
const SONG_ID_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
/** Limit from the Song Source API contract (`public/api/openapi.yaml`); `addSong` applies it to every new song. */
export const MAX_MIDI_BYTES = 2 * 1024 * 1024;

export type Json = Record<string, unknown>;

/** A response that does not match the expected format; `requestJson` turns it into a message about the source. */
export class FormatError extends Error {}

export function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength) {
    throw new FormatError(`pole "${field}" musi być tekstem o długości 1-${maxLength}`);
  }
  return value;
}

function optionalText(value: unknown, field: string, maxLength: number): string | null {
  return value === undefined || value === null ? null : text(value, field, maxLength);
}

function optionalNumber(value: unknown, field: string, min: number, max: number, integer: boolean): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new FormatError(`pole "${field}" musi być liczbą od ${min} do ${max}`);
  }
  return value;
}

function count(value: unknown, field: string, min: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    throw new FormatError(`pole "${field}" musi być liczbą całkowitą nie mniejszą niż ${min}`);
  }
  return value;
}

function readSourceInfo(json: unknown): SourceInfo {
  if (!isRecord(json)) throw new FormatError('odpowiedź nie jest obiektem JSON');
  if (json.apiVersion !== SUPPORTED_API_VERSION) {
    throw new AppError(
      `Źródło używa wersji protokołu ${String(json.apiVersion)}, a aplikacja obsługuje wersję ${SUPPORTED_API_VERSION}.`,
    );
  }
  return {
    apiVersion: SUPPORTED_API_VERSION,
    name: text(json.name, 'name', 80),
    description: optionalText(json.description, 'description', 500),
    homepage: optionalText(json.homepage, 'homepage', 2000),
  };
}

function readSongSummary(json: unknown): SongSummary {
  if (!isRecord(json)) throw new FormatError('element listy "items" nie jest obiektem');
  const id = text(json.id, 'id', 100);
  if (!SONG_ID_PATTERN.test(id)) throw new FormatError(`identyfikator "${id}" ma niedozwolone znaki`);
  const tags = json.tags ?? [];
  if (!Array.isArray(tags)) throw new FormatError('pole "tags" musi być listą');
  return {
    id,
    title: text(json.title, 'title', 200),
    composer: optionalText(json.composer, 'composer', 200),
    difficulty: optionalNumber(json.difficulty, 'difficulty', 1, 5, true),
    durationSec: optionalNumber(json.durationSec, 'durationSec', 0, Number.MAX_SAFE_INTEGER, false),
    tags: tags.slice(0, 20).map((tag) => text(tag, 'tags', 40)),
    license: optionalText(json.license, 'license', 100),
  };
}

function readSearchPage(json: unknown): SearchPage {
  if (!isRecord(json)) throw new FormatError('odpowiedź nie jest obiektem JSON');
  if (!Array.isArray(json.items)) throw new FormatError('brak listy "items"');
  return {
    items: json.items.map(readSongSummary),
    page: count(json.page, 'page', 1),
    pageSize: count(json.pageSize, 'pageSize', 1),
    total: count(json.total, 'total', 0),
  };
}

/** Checks a source address typed by the user and returns it without a trailing slash. */
export function normalizeSourceUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch (error) {
    throw new AppError(`"${input.trim()}" nie jest adresem internetowym. Adres źródła zaczyna się od https://`, {
      cause: error,
    });
  }
  const local = url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname);
  if (url.protocol !== 'https:' && !local) throw new AppError('Adres źródła musi zaczynać się od https://');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

/** The `error.message` of a JSON error body, or null when the body is not in the contract's error format. */
function errorBodyMessage(body: string): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    // Not every server (or proxy in front of it) answers errors with JSON; the caller then uses the status text.
    return null;
  }
  return isRecord(parsed) && isRecord(parsed.error) && typeof parsed.error.message === 'string'
    ? parsed.error.message
    : null;
}

export async function request(baseUrl: string, path: string, accept: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, { headers: { Accept: accept }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new AppError(`Źródło ${baseUrl} nie odpowiada. Sprawdź połączenie z internetem.`, { cause: error });
  }
  if (!response.ok) {
    const detail = errorBodyMessage(await response.text()) ?? (response.statusText || 'brak opisu');
    throw new AppError(`Źródło ${baseUrl} zwróciło błąd ${response.status}: ${detail}`);
  }
  return response;
}

export async function requestJson<T>(baseUrl: string, path: string, read: (json: unknown) => T): Promise<T> {
  const response = await request(baseUrl, path, 'application/json');
  try {
    return read(await response.json());
  } catch (error) {
    if (error instanceof AppError) throw error;
    const detail = error instanceof FormatError ? error.message : 'to nie jest JSON';
    throw new AppError(`Źródło ${baseUrl} wysłało odpowiedź w złym formacie: ${detail}.`, { cause: error });
  }
}

export function fetchSourceInfo(baseUrl: string): Promise<SourceInfo> {
  return requestJson(baseUrl, '/source', readSourceInfo);
}

export function searchSource(baseUrl: string, query: string, page = 1): Promise<SearchPage> {
  const params = new URLSearchParams({ q: query, page: String(page) });
  return requestJson(baseUrl, `/songs?${params}`, readSearchPage);
}

export async function downloadSongMidi(baseUrl: string, songId: string): Promise<ArrayBuffer> {
  const response = await request(baseUrl, `/songs/${encodeURIComponent(songId)}/midi`, 'audio/midi');
  return response.arrayBuffer();
}
