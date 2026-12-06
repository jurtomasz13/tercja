# Status: Tercja

Plik stanu projektu. Krótko i aktualnie. To nie jest dziennik, historia jest w git.

- Stan na: 2026-12-06
- Etap / cel bieżący: pierwsza wersja gotowa do wypróbowania z prawdziwym pianinem; czeka na pierwszy commit

## Zrobione ostatnio

- Aplikacja PWA: biblioteka, odtwarzacz z trybami "Czekam na Ciebie", "Graj w tempie" i "Tylko słuchaj", wolna gra
  z nagrywaniem, postępy, ustawienia, kalibracja opóźnienia, kopia zapasowa.
- Song Source API v1: `public/api/openapi.yaml`, przewodnik `public/api/song-source-api.md`, `public/llms.txt`,
  przykładowy serwer w `source-server/` z testem kontraktu.
- Siedem utworów wbudowanych w domenie publicznej (`npm run songs`).
- Zapis sesji przy pauzie, wyjściu i schowaniu aplikacji; jedno podejście daje jeden wpis w historii.
- Pięć motywów wyglądu (Studio domyślny, Noc, Koncert, Papier, Kontrast), wybór w ustawieniach.
- Pasek zakładek na telefonie mieści wszystkie cztery zakładki bez przewijania.
- Poprawka: przy ustawionym opóźnieniu tryb "Graj w tempie" nie uznaje już dobrze zagranych nut za pominięte.
- Poprawka: włączona pętla jest widoczna ("Powtarzam takt N") i da się ją wyłączyć; podpowiedź "Zagraj: ..." znika
  z nut już zagranych.

## W toku

- Brak.

## Następne kroki

1. Pierwszy commit (na prośbę właściciela).
2. Próba z Yamahą P-145 na komputerze: połączenie, opóźnienie, czy klawisze i pedał przychodzą poprawnie.
3. Publikacja pod adresem `https://` (np. GitHub Pages), potrzebna do telefonu; wymaga zgody właściciela.
4. Próba na telefonie z Androidem przez przejściówkę OTG.

## Blokery i pytania do właściciela

- Publikacja aplikacji w internecie (GitHub Pages albo inny hosting): czy i gdzie.

## Ostatnie sprawdzenia

| Data | Co uruchomiono | Wynik |
|---|---|---|
| 2026-12-06 | `npx vitest run` | 45 testów przechodzi |
| 2026-12-06 | `npm run check` (svelte-check) | 0 błędów, 0 ostrzeżeń |
| 2026-12-06 | `npm run build` | zbudowane, 18 plików w pamięci offline (236 KiB) |
| 2026-12-06 | przeglądarka, `localhost:5173` z `localhost:8787` | dodanie źródła, wyszukanie i pobranie utworu, tryb "Graj w tempie" z wynikiem, zapis sesji, postępy, kopia zapasowa (zapis i wczytanie), wszystkie motywy, widok telefonu |

## Dług techniczny i propozycje

- Brak formatera (Prettier) w projekcie; kod formatowany ręcznie w jednym stylu.
- Nie sprawdzono na prawdziwym pianinie ani telefonie; obsługa MIDI i dźwięk z próbek (rozmiar pobierania
  nieznany) czekają na próbę.
- Przy starcie aplikacji przez ułamek sekundy widać motyw Studio, zanim wczyta się zapisany motyw.
- Indeks `bySong` w magazynie `sessions` (`src/library/db.ts`) nie jest używany. Kandydat do usunięcia, ale to zmiana
  schematu bazy u użytkowników, więc do decyzji właściciela.
- Komunikat "Telefon może wygasić ekran" pojawia się też, gdy przeglądarka odmówi blokady ekranu przy schowanej
  karcie; do obejrzenia przy próbie na telefonie.
