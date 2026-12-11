import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadCommonsMidi, searchCommons } from './commonsClient';
import { jsonResponse, stubFetch } from './testing';

function filePage(pageid: number, title: string, index: number, license: string) {
  return {
    pageid,
    ns: 6,
    title,
    index,
    imageinfo: [{ size: 2106, duration: 41.1, extmetadata: { LicenseShortName: { value: license, source: 'commons-desc-page' } } }],
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('searchCommons', () => {
  it('lists MIDI files in search order with their license and length', async () => {
    const fetchMock = stubFetch(jsonResponse({
      query: {
        searchinfo: { totalhits: 10 },
        pages: [
          filePage(79496251, 'File:Bach - Minuet in G Minor.mid', 4, 'Public domain'),
          filePage(86381319, 'File:Nannerl Notenbuch - Minuet in G (corr).mid', 2, 'CC BY-SA 4.0'),
        ],
      },
    }));
    const page = await searchCommons('minuet', 2);
    expect(page).toEqual({
      items: [
        { id: '86381319', title: 'Nannerl Notenbuch - Minuet in G (corr)', composer: null, difficulty: null, durationSec: 41.1, tags: [], license: 'CC BY-SA 4.0' },
        { id: '79496251', title: 'Bach - Minuet in G Minor', composer: null, difficulty: null, durationSec: 41.1, tags: [], license: 'public-domain' },
      ],
      page: 2,
      pageSize: 20,
      total: 10,
    });
    const url = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(url.searchParams.get('gsrsearch')).toBe('filemime:audio/midi minuet');
    expect(url.searchParams.get('gsroffset')).toBe('20');
  });

  it('treats an answer without pages as no results', async () => {
    stubFetch(jsonResponse({ batchcomplete: true, query: { searchinfo: { totalhits: 0 } } }));
    expect(await searchCommons('qqqzzz')).toMatchObject({ items: [], total: 0 });
  });

  it('reports an answer without search data as a broken response, not as no results', async () => {
    stubFetch(jsonResponse({ batchcomplete: true }));
    await expect(searchCommons('chopin')).rejects.toThrow('złym formacie: brak pola "query"');
    stubFetch(jsonResponse({ query: { pages: [] } }));
    await expect(searchCommons('chopin')).rejects.toThrow('brak liczby wyników');
  });

  it('passes on an error the API reports with status 200', async () => {
    stubFetch(jsonResponse({ error: { code: 'badvalue', info: 'Unrecognized value for parameter "gsrnamespace".' } }));
    await expect(searchCommons('x')).rejects.toThrow('Wikimedia Commons odrzuciło zapytanie: Unrecognized value');
  });
});

describe('downloadCommonsMidi', () => {
  it('looks up the file address and downloads the file', async () => {
    const midi = new Uint8Array([0x4d, 0x54, 0x68, 0x64]);
    const fetchMock = stubFetch(
      jsonResponse({ query: { pages: [{ pageid: 79496250, title: 'File:Bach - Minuet in G Major.mid', imageinfo: [{ url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Bach_-_Minuet_in_G_Major.mid?utm_source=commons.wikimedia.org' }] }] } }),
      new Response(midi.slice().buffer),
    );
    expect(new Uint8Array(await downloadCommonsMidi('79496250'))).toEqual(midi);
    expect(String(fetchMock.mock.calls[1]![0])).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/a/ab/Bach_-_Minuet_in_G_Major.mid?utm_source=commons.wikimedia.org',
    );
  });

  it('says when the file is gone', async () => {
    stubFetch(jsonResponse({ query: { pages: [{ pageid: 79496250, missing: true }] } }));
    await expect(downloadCommonsMidi('79496250')).rejects.toThrow('Tego pliku nie ma już');
  });
});
