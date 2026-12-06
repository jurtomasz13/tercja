// Example song source for Tercja (Song Source API v1, see public/api/openapi.yaml).
// Needs only Node.js 24 or newer: `node source-server/server.ts [folder]`.
// The folder holds catalog.json and the MIDI files it lists (format: source-server/README.md).
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { components } from '../src/library/sourceApi.generated.ts';

type SongSummary = components['schemas']['SongSummary'];
type SourceInfo = components['schemas']['SourceInfo'];
type SearchPage = components['schemas']['SearchPage'];
type CatalogEntry = SongSummary & { file: string };

export interface SourceServerOptions {
  folder: string;
  info: SourceInfo;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_QUERY_LENGTH = 200;
const SAFE_FILE_NAME = /^[\w.-]+\.midi?$/i;
const SONG_MIDI_PATH = /^\/songs\/([A-Za-z0-9._-]{1,100})\/midi$/;

class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Lower case without Polish and other diacritics, so "oda do radosci" finds "Oda do radości". */
function searchable(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();
}

async function readCatalog(folder: string): Promise<CatalogEntry[]> {
  const catalog = JSON.parse(await readFile(join(folder, 'catalog.json'), 'utf8')) as { songs: CatalogEntry[] };
  for (const entry of catalog.songs) {
    if (!SAFE_FILE_NAME.test(entry.file)) throw new Error(`catalog.json: unsafe file name "${entry.file}"`);
  }
  return catalog.songs;
}

function positiveInteger(value: string | null, name: string, fallback: number, max: number): number {
  if (value === null) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > max) {
    throw new HttpError(400, 'bad_request', `Parametr ${name} musi być liczbą całkowitą od 1 do ${max}.`);
  }
  return number;
}

function search(catalog: readonly CatalogEntry[], params: URLSearchParams): SearchPage {
  const query = params.get('q') ?? '';
  if (query.length > MAX_QUERY_LENGTH) {
    throw new HttpError(400, 'bad_request', `Zapytanie może mieć najwyżej ${MAX_QUERY_LENGTH} znaków.`);
  }
  const page = positiveInteger(params.get('page'), 'page', 1, Number.MAX_SAFE_INTEGER);
  const pageSize = positiveInteger(params.get('pageSize'), 'pageSize', DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  const words = searchable(query).split(/\s+/).filter(Boolean);
  const matches = catalog.filter((entry) => {
    const text = searchable([entry.title, entry.composer ?? '', ...(entry.tags ?? [])].join(' '));
    return words.every((word) => text.includes(word));
  });
  const items = matches.slice((page - 1) * pageSize, page * pageSize).map(({ file: _file, ...summary }) => summary);
  return { items, page, pageSize, total: matches.length };
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function route(request: IncomingMessage, response: ServerResponse, options: SourceServerOptions, catalog: CatalogEntry[]) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (request.method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Źródło obsługuje tylko zapytania GET.');
  if (url.pathname === '/source') return sendJson(response, 200, options.info);
  if (url.pathname === '/songs') return sendJson(response, 200, search(catalog, url.searchParams));
  const songId = SONG_MIDI_PATH.exec(url.pathname)?.[1];
  const entry = songId ? catalog.find((song) => song.id === songId) : undefined;
  if (songId && !entry) throw new HttpError(404, 'not_found', `Nie ma utworu o identyfikatorze "${songId}".`);
  if (!entry) throw new HttpError(404, 'not_found', `Nie ma adresu ${url.pathname}.`);
  const bytes = await readFile(join(options.folder, entry.file));
  response.writeHead(200, { 'Content-Type': 'audio/midi', 'Content-Length': bytes.length });
  response.end(bytes);
}

export async function createSourceServer(options: SourceServerOptions): Promise<Server> {
  const catalog = await readCatalog(options.folder);
  return createServer((request, response) => {
    // The app runs on another origin, so every answer (errors too) must allow cross-origin reads.
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Accept');
    if (request.method === 'OPTIONS') {
      response.writeHead(204).end();
      return;
    }
    route(request, response, options, catalog).catch((error: unknown) => {
      if (error instanceof HttpError) {
        sendJson(response, error.status, { error: { code: error.code, message: error.message } });
        return;
      }
      console.error(error);
      sendJson(response, 500, { error: { code: 'internal', message: 'Błąd serwera źródła.' } });
    });
  });
}

if (import.meta.main) {
  const folder = resolve(process.argv[2] ?? fileURLToPath(new URL('../public/songs', import.meta.url)));
  const port = Number(process.env.PORT ?? 8787);
  const server = await createSourceServer({
    folder,
    info: {
      apiVersion: 1,
      name: process.env.SOURCE_NAME ?? 'Przykładowe źródło Tercji',
      description: `Utwory z folderu ${folder}`,
    },
  });
  server.listen(port, () => console.log(`Song source on http://localhost:${port} serving ${folder}`));
}
