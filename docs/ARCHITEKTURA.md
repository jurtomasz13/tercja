# Architektura: Tercja

## 1. Co to jest

Aplikacja webowa do nauki gry na pianinie cyfrowym podłączonym kablem USB albo przez Bluetooth MIDI (sprawdzana z Roland FP-30X). Pokazuje
wciskane klawisze, prowadzi przez utwory z plików MIDI spadającymi nutami, ocenia grę i zapisuje postępy. Działa
w Chrome i Edge na komputerze oraz w Chrome na Androidzie. Decyzja: `docs/adr/ADR-001-technologia.md`.

## 2. Otoczenie

| System zewnętrzny | Kierunek | Jak się łączymy | Uwagi |
|---|---|---|---|
| pianino (USB-MIDI) | wejście | Web MIDI API (`navigator.requestMIDIAccess`) | tylko odczyt klawiszy i pedału |
| pianino (Bluetooth MIDI) | wejście | Web Bluetooth (`navigator.bluetooth.requestDevice`), pakiety czyta `web-ble-midi` | pianino wybiera użytkownik z listy przeglądarki po każdym uruchomieniu |
| próbki fortepianu | pobieranie | smplr, `smpldsnds.github.io`, kopia w Cache API | domena publiczna |
| źródła piosenek | pobieranie | HTTP według `public/api/openapi.yaml` | adresy dodaje użytkownik |
| Wikimedia Commons | pobieranie | MediaWiki API (`commons.wikimedia.org/w/api.php`, `origin=*`), pliki z `upload.wikimedia.org` | wbudowane w wyszukiwarkę, bez klucza |
| Mutopia Project | pobieranie przy `npm run songs` | pliki `.mid` i `.rdf` z `mutopiaproject.org/ftp/` | serwer nie pozwala na zapytania ze stron, dlatego pliki są w `public/songs/` |
| IndexedDB przeglądarki | zapis i odczyt | biblioteka `idb` | jedyne miejsce danych |

## 3. Kształt systemu

```
 pianino --USB--> Web MIDI ------------+
 pianino --Bluetooth--> Web Bluetooth --+--> midi/keyInput --+--> ui (klawiatura na ekranie)
 dotyk na klawiaturze ekranowej -----------------------------+--> practice/Player --> practice/PracticeEngine (ocena)
                                                                       |                 |
                                                      audio/piano <----+                 v
                                                                             progress/sessions (IndexedDB)
 źródła piosenek (HTTP) --> library/sourceClient --+
 Wikimedia Commons (HTTP) --> library/commonsClient -+--> library/sources (katalogi) --> library/songs (IndexedDB) --> song/parseMidi --> Song
```

Dwie osobne aplikacje w repozytorium:

- `src/`: aplikacja w przeglądarce (PWA), bez własnego serwera.
- `source-server/`: przykładowy serwer źródła piosenek dla integratorów, Node.js bez zależności.

## 4. Moduły i zależności

Lista modułów jest w jednym miejscu: `MAPA_KODU.md` §2.

Reguły zależności:

- `song`, `practice/engine.ts`, `practice/score.ts`, `progress/stats.ts`, `ui/keyboardLayout.ts` to czysta logika:
  bez DOM, IndexedDB, dźwięku i odczytu zegara. Mają testy jednostkowe.
- Tylko `library/db.ts` otwiera IndexedDB. Repozytoria (`library/songs.ts`, `library/sources.ts`,
  `progress/sessions.ts`, `settings/settings.svelte.ts`) korzystają z niego.
- Tylko `midi/keyInput.ts` przyjmuje klawisze (z pianina i z ekranu). Reszta subskrybuje zdarzenia.
- Tylko `audio/piano.svelte.ts` tworzy `AudioContext` i gra dźwięki.
- Komponenty `ui` nie wołają `fetch` ani IndexedDB bezpośrednio, tylko przez moduły wyżej.

## 5. Warstwy

- Domena (czysta): model utworu, silnik ćwiczenia, wzór oceny, statystyki, geometria klawiatury.
- Aplikacja: `practice/player.svelte.ts` (zegar, dźwięk, metronom, zapis sesji), repozytoria, kopia zapasowa.
- Infrastruktura: IndexedDB, Web MIDI, Web Audio, HTTP do źródeł.
- Interfejs: ekrany i komponenty Svelte w `src/ui`.

## 6. Przepływ danych

Granie utworu:

1. Ekran biblioteki wybiera `SongRecord`, `song/parseMidi.ts` zamienia bajty MIDI na `Song`.
2. `Player` tworzy `PracticeEngine` z wybranym trybem, rękami i tempem.
3. Co klatkę (`requestAnimationFrame`) `Player` przesuwa pozycję w silniku; silnik zwraca przedział czasu, w którym
   `Player` gra nuty akompaniamentu i metronom.
4. Klawisz z `keyInput` trafia do silnika z pozycją w utworze poprawioną o opóźnienie. Silnik ocenia trafienie
   i o to samo opóźnienie później uznaje nutę za pominiętą, bo klawisz zagrany w czas jeszcze może być w drodze.
5. `Player` zapisuje `Session` w historii przy pauzie, końcu utworu, wyjściu z ekranu i schowaniu aplikacji (telefon,
   zamknięta karta), gdy ćwiczenie trwało co najmniej 10 sekund. Kolejne zapisy tego samego podejścia poprawiają
   jeden wpis (`SessionWriter`). Nowy wpis dostaje nowe podejście: "Zagraj jeszcze raz" po wyniku, "Graj" po końcu
   utworu albo zmiana ustawień ćwiczenia. Przewinięcie, także przyciskiem "Od początku", zostaje w tym samym podejściu. Wolna gra zapisuje
   się tak samo.

Pobranie piosenki ze źródła: `listCatalogs` w `library/sources.ts` daje listę katalogów (Wikimedia Commons przez
`commonsClient` i dodane źródła przez `sourceClient`). Wyszukiwarka pyta wszystkie naraz, klienci sprawdzają
odpowiedzi, plik MIDI trafia do `library/songs.ts` razem z adresem katalogu i numerem utworu w nim.

## 7. Dane

Baza IndexedDB `tercja`, schemat i wersja w `src/library/db.ts`:

| Magazyn | Klucz | Zawartość | Właściciel |
|---|---|---|---|
| `songs` | `id` (UUID) | metadane, bajty MIDI, ulubione | `library/songs.ts` |
| `sessions` | `id` (autonumer), indeks `songId` | wynik każdego podejścia | `progress/sessions.ts` |
| `sources` | `url` | dodane źródła piosenek | `library/sources.ts` |
| `settings` | `"settings"` | jeden rekord ustawień | `settings/settings.svelte.ts` |
| `drafts` | `"recording"` | nagranie jeszcze niezapisane w bibliotece (od wersji 2 bazy); kopia zapasowa go nie zawiera | `library/drafts.ts` |

Wartości pochodne (wynik za nuty, za rytm i łączny, medal, liczba podejść, ostatnie granie, seria tygodni) liczy się
z sesji, nie zapisuje.

## 8. Zasady przekrojowe

| Temat | Jak w tym projekcie | Gdzie w kodzie |
|---|---|---|
| obsługa błędów | wyjątek z polskim komunikatem dla użytkownika, ekran pokazuje go w pasku błędu | `src/ui/errors.svelte.ts` |
| konfiguracja | ustawienia użytkownika w IndexedDB, brak konfiguracji serwerowej | `src/settings/settings.svelte.ts` |
| czas | pozycja w utworze w sekundach; czas rzeczywisty z `performance.now()`, daty sesji jako znacznik ms, dni w strefie urządzenia | `src/practice`, `src/progress/stats.ts` |
| bezpieczeństwo | brak sekretów; odpowiedzi źródeł i Wikimedia Commons sprawdzane przed użyciem; pliki MIDI tylko parsowane | `src/library/sourceClient.ts`, `src/library/commonsClient.ts` |
| wydajność | rysowanie na jednym Canvas, wyszukiwanie nut binarne, bez przerysowania DOM co klatkę | `src/ui/components/PianoCanvas.svelte` |
| testy | Vitest, testy obok pliku (`*.test.ts`), tylko czysta logika, klient źródeł, zapis sesji (z podstawioną funkcją zapisu do bazy) i serwer | `src/**`, `source-server` |
| wygląd | kolory tylko ze zmiennych CSS; motyw to atrybut `data-theme` na `<html>`, ustawiany z `settings.theme`; bez zaokrągleń | `src/app.css`, `src/ui/theme.ts` |

## 9. Decyzje

Lista ADR: `docs/adr/`. ADR-001: aplikacja webowa w TypeScript i Svelte, dane na urządzeniu, otwarty protokół źródeł.
