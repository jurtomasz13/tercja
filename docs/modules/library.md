# Moduł: library

## Odpowiedzialność

Biblioteka utworów na urządzeniu, źródła utworów i rozmowa z nimi według Song Source API, wyszukiwanie plików MIDI
w Wikimedia Commons, kopia zapasowa całej bazy.
Jest właścicielem połączenia z IndexedDB (`db.ts`).

## Czego ten moduł NIE robi

Nie ocenia gry i nie liczy statystyk (to `practice` i `progress`), nie pokazuje niczego (to `ui`).

## Publiczny kontrakt

| Element | Rodzaj | Opis |
|---|---|---|
| `addSong`, `listSongs`, `getSong`, `loadSong`, `setFavorite`, `deleteSong`, `importMidiFile` | funkcje | biblioteka; `addSong` sprawdza plik, czytając go `parseMidi` |
| `seedBuiltinSongs` | funkcja | dodaje utwory z `public/songs/catalog.json`, których jeszcze nie dodawano (usunięte nie wracają) |
| `addSource`, `listSources`, `removeSource` | funkcje | źródła; `addSource` najpierw pyta źródło o `/source` |
| `listCatalogs`, `SongCatalog` | funkcja, typ | wszystko, co przeszukuje wyszukiwarka: Wikimedia Commons, potem dodane źródła; każdy katalog ma `search` i `download` |
| `searchCommons`, `downloadCommonsMidi` | funkcje | Wikimedia Commons: wyszukiwanie z `filemime:audio/midi`, numer strony pliku jako identyfikator utworu |
| `fetchSourceInfo`, `searchSource`, `downloadSongMidi` | funkcje | klient API; każda odpowiedź jest sprawdzana według kontraktu |
| `loadDraft`, `saveDraft`, `clearDraft` | funkcje | niedokończone nagranie (jedno), magazyn `drafts` |
| `exportBackup`, `importBackup` | funkcje | kopia: JSON z magazynami z `STORE_NAMES`, MIDI w base64; wczytanie zastępuje te dane, niedokończone nagranie zostaje |
| `db`, `STORE_NAMES` | funkcja, stała | jedyne wejście do IndexedDB; gdy inna karta trzyma starszą wersję bazy, `db()` kończy się błędem z prośbą o zamknięcie kart |

## Zależności

- Używa: `song/parseMidi`, `settings`, kontraktu `public/api/openapi.yaml` (przez wygenerowane typy), MediaWiki API
  Wikimedia Commons.
- Używany przez: ekrany biblioteki, ustawień i postępów, `practice`, `progress`.

## Dane

Magazyny `songs`, `sources`, `settings`, `drafts` i połączenie z bazą; magazyn `sessions` należy do `progress`. Schemat:
`docs/ARCHITEKTURA.md` §7.

## Gdzie co dodawać w tym module

| Rzecz | Katalog / plik | Wzorzec |
|---|---|---|
| nowe pole utworu | `SongRecord` w `songs.ts`, `addSong`; stare rekordy go nie mają | `license` |
| zmiana API źródeł | najpierw `public/api/openapi.yaml`, potem `npm run api:types`, `sourceClient.ts`, `source-server/server.ts`, przewodnik `public/api/song-source-api.md` | pole `tags` |
| nowy katalog przeszukiwany zawsze | klient obok `commonsClient.ts` zwracający `SearchPage`, pozycja w `listCatalogs` | `COMMONS_CATALOG` |
| nowy magazyn bazy | `TercjaDb`, `DB_VERSION` + 1, `upgrade`, `STORE_NAMES` | `sources` |

## Testy

`npx vitest run src/library source-server`. Test kontraktu: `source-server/server.test.ts`.
