import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../shared/appError';
import { normalizeSourceUrl, searchSource, fetchSourceInfo } from './sourceClient';

function respondWith(body: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
}

afterEach(() => vi.unstubAllGlobals());

describe('normalizeSourceUrl', () => {
  it('accepts https and local http addresses without the trailing slash', () => {
    expect(normalizeSourceUrl(' https://nuty.example.org/tercja/ ')).toBe('https://nuty.example.org/tercja');
    expect(normalizeSourceUrl('http://localhost:8787')).toBe('http://localhost:8787');
  });

  it('rejects plain http on the internet and text that is not an address', () => {
    expect(() => normalizeSourceUrl('http://nuty.example.org')).toThrow('https://');
    expect(() => normalizeSourceUrl('nuty')).toThrow(AppError);
  });
});

describe('searchSource', () => {
  it('reads a valid page and fills missing optional fields with null', async () => {
    respondWith({ items: [{ id: 'oda', title: 'Oda do radości', extra: 1 }], page: 1, pageSize: 20, total: 1 });
    const page = await searchSource('https://nuty.example.org', 'oda');
    expect(page.items).toEqual([
      { id: 'oda', title: 'Oda do radości', composer: null, difficulty: null, durationSec: null, tags: [], license: null },
    ]);
  });

  it('rejects a response that breaks the contract and says which field is wrong', async () => {
    respondWith({ items: [{ id: 'oda', title: 'Oda', difficulty: 9 }], page: 1, pageSize: 20, total: 1 });
    await expect(searchSource('https://nuty.example.org', '')).rejects.toThrow('pole "difficulty"');
    respondWith({ items: [{ id: '../etc', title: 'X' }], page: 1, pageSize: 20, total: 1 });
    await expect(searchSource('https://nuty.example.org', '')).rejects.toThrow('niedozwolone znaki');
  });

  it('passes on the error message sent by the source', async () => {
    respondWith({ error: { code: 'bad_request', message: 'Za długie zapytanie.' } }, 400);
    await expect(searchSource('https://nuty.example.org', 'x')).rejects.toThrow('błąd 400: Za długie zapytanie.');
  });

  it('reports a source that cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(searchSource('https://nuty.example.org', 'x')).rejects.toThrow('nie odpowiada');
  });
});

describe('fetchSourceInfo', () => {
  it('refuses a source with another protocol version', async () => {
    respondWith({ apiVersion: 2, name: 'Nowe' });
    await expect(fetchSourceInfo('https://nuty.example.org')).rejects.toThrow('wersji protokołu 2');
  });
});
