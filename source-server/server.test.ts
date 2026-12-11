import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { downloadSongMidi, fetchSourceInfo, searchSource } from '../src/library/sourceClient';
import { parseMidi } from '../src/song/parseMidi';
import { createSourceServer } from './server';

// Contract test: the app's client talks to the example server over real HTTP.
const folder = fileURLToPath(new URL('../public/songs', import.meta.url));
const songCount = (JSON.parse(readFileSync(`${folder}/catalog.json`, 'utf8')) as { songs: unknown[] }).songs.length;
let baseUrl = '';
let close: () => void = () => {};

beforeAll(async () => {
  const server = await createSourceServer({ folder, info: { apiVersion: 1, name: 'Test' } });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});

afterAll(() => close());

describe('example song source', () => {
  it('describes itself in the format the app accepts', async () => {
    expect(await fetchSourceInfo(baseUrl)).toMatchObject({ apiVersion: 1, name: 'Test' });
  });

  it('finds songs ignoring case and Polish letters, page by page', async () => {
    const found = await searchSource(baseUrl, 'ODA RADOSCI');
    expect(found.items.map((song) => song.id)).toEqual(['oda-do-radosci']);

    const response = await fetch(`${baseUrl}/songs?pageSize=2&page=2`);
    const page = await response.json();
    expect(page).toMatchObject({ page: 2, pageSize: 2, total: songCount });
    expect(page.items).toHaveLength(2);
    expect(page.items[0]).not.toHaveProperty('file');
  });

  it('serves a MIDI file the app can play', async () => {
    const bytes = await downloadSongMidi(baseUrl, 'panie-janie');
    expect(parseMidi(bytes, 'Panie Janie').notes.length).toBeGreaterThan(20);
  });

  it('answers errors in the contract format with CORS headers', async () => {
    const missing = await fetch(`${baseUrl}/songs/nie-ma/midi`);
    expect(missing.status).toBe(404);
    expect(missing.headers.get('access-control-allow-origin')).toBe('*');
    expect(await missing.json()).toEqual({
      error: { code: 'not_found', message: 'Nie ma utworu o identyfikatorze "nie-ma".' },
    });
    await expect(searchSource(baseUrl, 'x'.repeat(201))).rejects.toThrow('błąd 400');
    expect((await fetch(`${baseUrl}/songs?pageSize=51`)).status).toBe(400);
  });
});
