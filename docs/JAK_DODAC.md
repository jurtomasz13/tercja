# Jak dodać: przepisy

Przed każdym przepisem sprawdź `MAPA_KODU.md`, czy to już nie istnieje.

## Nowy utwór wbudowany

1. Utwór zapisany nutami: dopisz definicję do tablicy `songs` w `scripts/build-songs.ts` (zapis nut opisany na
   początku pliku). Tylko utwory z domeny publicznej albo własne aranżacje.
   Utwór z Mutopia Project: dopisz pozycję do `mutopiaPieces`, `path` to folder utworu pod
   `https://www.mutopiaproject.org/ftp/` (nazwy folderów są w repozytorium `MutopiaProject/MutopiaProject`, katalog
   `ftp/`). Tylko utwory z licencją Public Domain.
2. `npm run songs` (potrzebny internet). Skrypt sprawdza, czy obie ręce utworu zapisanego nutami mają tę samą
   długość, a przy utworze z Mutopii, czy licencja w pliku `.rdf` to Public Domain. Zapisuje
   `public/songs/<id>.mid` oraz `catalog.json`.
3. Utwór pojawi się u użytkowników przy następnym uruchomieniu (`seedBuiltinSongs` dodaje nowe pozycje katalogu).

## Zmiana API źródeł

1. Zmień `public/api/openapi.yaml`. Nowe pole ma być opcjonalne; zmiana, która psuje istniejące źródła, to nowa
   wartość `apiVersion` i decyzja w ADR.
2. `npm run api:types` (wygeneruje `src/library/sourceApi.generated.ts`).
3. Sprawdzanie odpowiedzi: `src/library/sourceClient.ts` (`readSongSummary` i podobne) oraz test
   `sourceClient.test.ts`.
4. Przykładowy serwer `source-server/server.ts` i test kontraktu `source-server/server.test.ts`.
5. Przewodnik `public/api/song-source-api.md` i skrót w `public/llms.txt`.

## Nowe ustawienie

1. Pole i wartość domyślna w `Settings` albo `PracticePreferences` (`src/settings/settings.svelte.ts`). Stare zapisane
   ustawienia dostaną wartość domyślną przy wczytaniu.
2. Kontrolka w `SettingsScreen.svelte` (ustawienia ogólne) albo `PracticeSettings.svelte` (ustawienia ćwiczenia),
   zmiana przez `updateSettings` w `attempt(...)`. Kontrolki: `Toggle` (tak/nie), `Choice` (jedna z kilku),
   `Stepper` (liczba). Opcja, której działanie nie wynika z nazwy, dostaje krótki opis; nie używaj zwykłego pola wyboru ani suwaka.
3. Użycie: czytaj `settings.<pole>`.

## Nowy magazyn albo indeks w bazie

1. `src/library/db.ts`: typ w `TercjaDb`, `DB_VERSION` o 1 wyżej, w `upgrade` tworzenie warunkowe według
   `oldVersion` (stare magazyny już istnieją u użytkowników).
2. Dane, które mają przejść na inne urządzenie: dopisz nazwę do `STORE_NAMES` i obsłuż ją w
   `src/library/backup.ts`. Dane tylko tego urządzenia (jak `drafts`) zostają poza `STORE_NAMES`, więc wczytanie
   kopii ich nie kasuje.
3. `docs/ARCHITEKTURA.md` §7.

## Nowy ekran

1. Plik w `src/ui/screens/<Nazwa>Screen.svelte`, wzorzec: `ProgressScreen.svelte` (dane w `onMount` przez `attempt`).
2. Pozycja w `Screen` i `tabs` w `src/App.svelte`.
3. Kolory i odstępy tylko ze zmiennych w `src/app.css`. Ekran na ciemnym tle sceny dostaje klasę `on-stage`.

## Nowy motyw

1. Blok `[data-theme='nazwa']` w `src/app.css` z pełną paletą (wzór: `night`). Kolory rąk zostają pomarańczowy
   (prawa) i niebieski (lewa), bo teksty w aplikacji je nazywają.
2. Nazwa w typie `Theme` i pozycja w `THEMES` w `src/ui/theme.ts`; kafelek w ustawieniach pojawi się sam.
3. Wiersz w `docs/GLOSARIUSZ.md` przy pojęciu "motyw".

## Nowa reguła oceny albo statystyka

1. Czysta funkcja w `src/practice/score.ts`, `engine.ts` albo `src/progress/stats.ts`, bez odczytu zegara (czas
   podaje wywołujący).
2. Test obok pliku z realistycznym przykładem (`src/song/testing.ts` do budowania utworu).
3. Opis reguły w `docs/modules/practice.md` i wiersz w `MAPA_KODU.md` §4.

## Nowy test

Plik `*.test.ts` obok testowanego pliku, Vitest w środowisku `node`. Komponentów Svelte nie testujemy; logikę
wydziel do pliku `.ts`.
