# Mapa kodu: co gdzie jest

Przed napisaniem nowej funkcji, typu, stałej albo komponentu sprawdź tutaj, a potem przeszukaj kod, bo mapa jest
indeksem, nie dowodem, że czegoś nie ma. Zmiana struktury = aktualizacja tej mapy w tej samej zmianie.

## 1. Katalogi

| Katalog | Co zawiera | Czego tu NIE ma |
|---|---|---|
| `src/` | aplikacja w przeglądarce | kodu serwera |
| `src/song/` | model utworu, czytanie MIDI, takty | oceny gry, dźwięku |
| `src/practice/` | silnik ćwiczenia, ocena, odtwarzacz, wolna gra, kalibracja | rysowania |
| `src/midi/` | wejście z pianina i ekranu, nazwy nut | logiki ćwiczenia |
| `src/audio/` | dźwięk fortepianu i metronom | decyzji, kiedy grać (to `practice/player.svelte.ts`) |
| `src/library/` | baza IndexedDB, biblioteka utworów, źródła, klient API źródeł, klient Wikimedia Commons, kopia zapasowa | interfejsu |
| `src/progress/` | historia sesji i statystyki | wykresów (to `src/ui/components`) |
| `src/settings/` | ustawienia użytkownika | |
| `src/shared/` | `AppError`, `median` | czegokolwiek z dziedziny |
| `src/ui/` | ekrany (`screens/`), komponenty (`components/`), geometria klawiatury, formatowanie, pasek błędów | dostępu do bazy i sieci |
| `public/songs/` | utwory wbudowane i `catalog.json`, generowane przez `npm run songs` | ręcznie edytowanych plików MIDI |
| `public/api/` | kontrakt `openapi.yaml` i przewodnik dla integratorów | |
| `public/llms.txt` | opis API dla agentów AI | |
| `scripts/` | `build-songs.ts`: definicje utworów wbudowanych i lista utworów pobieranych z Mutopia Project | |
| `source-server/` | przykładowy serwer źródła i test kontraktu | kodu aplikacji |
| `docs/` | dokumentacja projektu | |

## 2. Moduły

| Moduł | Odpowiedzialność | Katalog | Publiczny kontrakt (punkt wejścia) | Dokument |
|---|---|---|---|---|
| song | `Song` z pliku MIDI: nuty, ręce, takty, miary; nagranie i jego zapis do MIDI | `src/song` | `parseMidi`, typy w `song.ts`, `recording.ts` (`addPass`, `alignedNotes`, `arrange`, `recordingToMidi`) | `docs/modules/practice.md` |
| practice | ocena gry, tryby, pętle, odtwarzanie utworu, wolna gra, nagrywanie | `src/practice` | `PracticeEngine`, `Player`, `FreePlay`, `Recorder`, `accuracy`, `medalFor`, `estimateLatency` | `docs/modules/practice.md` |
| midi | klawisze z pianina (Web MIDI przez USB, Web Bluetooth) i z ekranu | `src/midi` | `emitKey`, `onKey`, `heldKeys`, `connectMidi`, `connectBluetooth`, stan `midi` | |
| audio | fortepian (smplr), metronom | `src/audio` | `startAudio`, `playNote`, `click`, `connectKeySound` | |
| library | utwory, źródła, kopia zapasowa, baza, niedokończone nagranie | `src/library` | `songs.ts`, `sources.ts`, `sourceClient.ts`, `commonsClient.ts`, `drafts.ts`, `backup.ts`, `db.ts` | `docs/modules/library.md` |
| progress | sesje i statystyki | `src/progress` | `SessionWriter`, `listSessions`, `listSongSessions`, `practiceByDay`, `practiceThisWeek`, `practiceDaysByWeek`, `weekStreak`, `songProgress`, `measureTrouble`, `worstStretch` | |
| settings | ustawienia | `src/settings` | `settings`, `updateSettings`, `updatePracticePreferences` | |
| ui | ekrany, komponenty, motywy | `src/ui` | `App.svelte` wybiera ekran i włącza motyw (`applyTheme`) | |

## 3. Wspólne elementy: używaj, nie twórz od nowa

| Element | Gdzie | Do czego / jak użyć |
|---|---|---|
| wywołanie API źródeł | `src/library/sourceClient.ts` | `fetchSourceInfo`, `searchSource`, `downloadSongMidi`; sprawdza odpowiedzi; `request` i `requestJson` używa też klient Commons |
| wyszukiwanie w Wikimedia Commons | `src/library/commonsClient.ts` | `searchCommons`, `downloadCommonsMidi` |
| lista przeszukiwanych katalogów | `src/library/sources.ts` | `listCatalogs` |
| typy API źródeł | `src/library/sourceApi.generated.ts` | generowane, nie edytować; `npm run api:types` |
| błędy dla użytkownika | `src/shared/appError.ts`, `src/ui/errors.svelte.ts` | rzucaj `AppError` z polskim tekstem; w UI `attempt(async () => ...)` albo `reportError` |
| ustawienia | `src/settings/settings.svelte.ts` | czytaj `settings`, zmieniaj `updateSettings` |
| baza | `src/library/db.ts` | `db()`; nowy magazyn = nowa wersja bazy, a jeśli ma być w kopii zapasowej, wpis w `STORE_NAMES` |
| klawisze | `src/midi/keyInput.ts` | `onKey` do nasłuchu, `emitKey` jako jedyne wejście |
| nazwy nut | `src/midi/noteNames.ts` | `noteName(pitch, naming, withOctave)` |
| czas klawisza bez opóźnienia pianina | `src/practice/latency.ts` | `intendedTime(event)`: ocena gry i nagrywanie |
| mediana | `src/shared/median.ts` | `median(values)`: kalibracja opóźnienia i wynik zwykły utworu |
| wyszukiwanie binarne po czasie | `src/song/song.ts` | `lowerBound`, `measureAt`, `measureRange`, `beatSecAt` (długość uderzenia w danym miejscu) |
| geometria klawiatury | `src/ui/keyboardLayout.ts` | `keyRange`, `layoutKeys`, `keyAt` |
| formatowanie | `src/ui/format.ts` | czas, procenty, minuty, daty, dzień "11.12" (`formatDay`), takty "takt 3" / "takty 3-4" (`formatMeasures`), licencja, liczba z odmienionym rzeczownikiem (`formatDays`, `formatAttempts`, `formatNotes`, `formatSemitones`) |
| zapis sesji | `src/progress/sessions.ts` | `SessionWriter`: jeden na podejście, `save` dodaje albo poprawia wpis, `startNew` zaczyna następny |
| kolory i wymiary | `src/app.css` | zmienne CSS: wymiary w `:root`, kolory w blokach `[data-theme=...]`, klasa `on-stage` przełącza na kolory sceny odtwarzacza; Canvas czyta kolory przez `getComputedStyle` przy montowaniu |
| motywy | `src/ui/theme.ts`, `src/ui/components/ThemePicker.svelte` | lista `THEMES`, `applyTheme`; wybór w ustawieniach |
| wybór opcji | `src/ui/components/Choice.svelte` | grupa równych przycisków z jednym wybranym; `description` opcji widać pod grupą (bez dymków, bo telefon ich nie pokaże) |
| włącz / wyłącz | `src/ui/components/Toggle.svelte` | przełącznik z lampką WŁ./WYŁ., nazwą i opisem; zamiast pól wyboru (checkbox). Przełącznik nazw nut, używany w ustawieniach i przy utworze: `NoteNamesToggle.svelte` |
| wartość liczbowa | `src/ui/components/Stepper.svelte` | − / pasek przeciągany palcem / +, z zakresem i krokiem; bez `description` wersja kompaktowa (tempo w odtwarzaczu); zamiast suwaków, poza paskiem utworu `Timeline` |
| ustawienia ćwiczenia | `src/ui/components/PracticeSettings.svelte` | z `player`: zmienia bieżący utwór i zapamiętuje wybór; bez niego: ustawienia, od których zaczyna się każdy utwór |
| chowanie górnego paska | `src/ui/components/TopBarToggle.svelte` | wstaw na końcu paska; gdy pasek jest schowany (`settings.topBarHidden`), wstaw sam komponent w miejsce paska, w pustym `div`, żeby układ ekranu zachował swój pierwszy wiersz |
| połączenie z pianinem | `src/ui/components/PianoConnection.svelte` | stan połączenia, przyciski USB i Bluetooth, instrukcje; panel w ustawieniach |
| wykresy | `src/ui/components/BarChart.svelte`, `LineChart.svelte` | słupki (dni, tygodnie, z linią celu), linia wartości z podanymi poziomami siatki |
| pasek taktów z kłopotami | `src/ui/components/MeasureStrip.svelte` | takty utworu pocieniowane według `measureTrouble`, kliknięcie wybiera takt |
| panel nagrywania | `src/ui/components/RecordingPanel.svelte` | ustawienia przed nagraniem, stan nagrywania, przegląd z tytułem, wyrównaniem, dograniem ręki i zapisem |
| zapis pliku przez przeglądarkę | `src/ui/download.ts` | `downloadFile(blob, nazwa)`: kopia zapasowa, plik MIDI utworu |
| dane testowe utworu | `src/song/testing.ts` | `makeSong([[pitch, start, duration, hand], ...])` |
| podstawiony `fetch` w testach | `src/library/testing.ts` | `stubFetch(jsonResponse(...), ...)`: odpowiedzi po kolei |

## 4. Reguły biznesowe używane w kilku miejscach (każda w jednym miejscu)

| Reguła | Gdzie (plik / typ) | Test |
|---|---|---|
| nuty = trafione / (trafione + pominięte + złe); rytm = punkty za czas / trafione; wynik = punkty za czas / ocenione | `src/practice/score.ts` `accuracy`, `rhythm`, `score` | `engine.test.ts`, `stats.test.ts` |
| punkty za czas 1 / 0,7 / 0,35 | `src/practice/score.ts` `TIMING_CREDIT` | `engine.test.ts` |
| medale 80/90/96/100% wyniku, tylko w trybie "Graj w tempie" | `src/practice/score.ts` `MEDAL_MIN_SCORE`, `medalFor`; tryb w `stats.ts` i `ResultsPanel.svelte` | `stats.test.ts` |
| propozycja trybu w tempie po wyniku za nuty od 90% w trybie czekania | `src/practice/score.ts` `READY_FOR_FLOW_ACCURACY` | |
| przypisanie rąk (nazwy ścieżek, dwie ścieżki albo podział na C4) | `src/song/parseMidi.ts` | `parseMidi.test.ts` |
| nagranie: przejścia rąk, wyrównanie do siatki, przycięcie do taktu pierwszej nuty, plik MIDI z ręką na ścieżce | `src/song/recording.ts` | `recording.test.ts` |
| odliczanie, czas 0 nagrania i opóźnienie pianina przy nagrywaniu | `src/practice/recorder.svelte.ts` | `recorder.test.ts` |
| akord w trybie czekania, zawahanie, okno czasowe jako część uderzenia (30-250 ms), stopnie trafienia, takty z kłopotem, opóźnienie wejścia, przyspieszanie po 3 dobrych przejściach | `src/practice/engine.ts` | `engine.test.ts` |
| cel w dniach na tydzień, seria tygodni, minuty dzienne | `src/progress/stats.ts` | `stats.test.ts` |
| najlepszy, zwykły (mediana 5) i pierwszy w dniu wynik oraz wykres utworu tylko z podejść w tempie zagranych do końca | `src/progress/stats.ts` `songProgress` | `stats.test.ts` |
| kłopoty w taktach z 5 ostatnich ukończonych podejść, propozycja pętli do 4 taktów | `src/progress/stats.ts` `measureTrouble`, `worstStretch` | `stats.test.ts` |
| wpisy historii sprzed oceny rytmu: brak punktów za czas, zawahań i taktów z kłopotem | `src/progress/sessions.ts` `UNKNOWN_IN_OLDER_ENTRIES` | |
| minimalna długość zapisanej sesji (10 s), jedno podejście = jeden wpis | `src/progress/sessions.ts` `MIN_SESSION_SEC`, `SessionWriter` | `sessions.test.ts` |
| odmiana rzeczownika po liczbie (1 podejście, 2 podejścia, 5 podejść) | `src/ui/format.ts` `countOf` | `format.test.ts` |
| limit pliku MIDI 2 MB | `src/library/sourceClient.ts` `MAX_MIDI_BYTES`, sprawdzany w `src/library/songs.ts` `addSong` | |
| kalibracja opóźnienia (mediana) | `src/practice/latency.ts` | `latency.test.ts` |

## 5. Wspólne stałe, enumy, słowniki

| Nazwa | Gdzie | Znaczenie |
|---|---|---|
| `PracticeMode`, `HandsChoice`, `MODE_LABELS`, `HANDS_LABELS` | `src/practice/engine.ts` | tryby i wybór rąk z polskimi nazwami |
| `SessionMode` | `src/progress/sessions.ts` | tryby zapisywane w historii (bez "słuchaj", z wolną grą) |
| `NoteNaming`, `NAMING_LABELS` | `src/midi/noteNames.ts` | systemy nazw nut |
| `MEDAL_LABELS` | `src/practice/score.ts` | polskie nazwy medali |
| `LOWEST_PITCH`, `HIGHEST_PITCH` | `src/song/song.ts` | zakres 88 klawiszy |
| `STORE_NAMES` | `src/library/db.ts` | magazyny w kopii zapasowej (wszystkie poza `drafts`) |
| `Theme`, `THEMES` | `src/ui/theme.ts` | motywy i ich polskie nazwy |
