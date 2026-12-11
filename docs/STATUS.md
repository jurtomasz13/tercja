# Status: Tercja

Plik stanu projektu. Krótko i aktualnie. To nie jest dziennik, historia jest w git.

- Stan na: 2026-12-11
- Etap / cel bieżący: aplikacja opublikowana na GitHub Pages (https://jurtomasz13.github.io/tercja/), próba na telefonie
  i z Rolandem FP-30X

## Zrobione ostatnio

- Połączenie z pianinem przez Bluetooth MIDI (przycisk "Połącz przez Bluetooth", Web Bluetooth) obok kabla USB;
  panel pianina z instrukcjami w `PianoConnection.svelte`. Pianino właściciela to Roland FP-30X.
- Poprawka: najlepszy wynik, medal i wykres utworu liczą się tylko z podejść zagranych do końca (wcześniej
  10 sekund bez błędu dawało 100%).
- Kontrolki w stylu panelu maszyny: `Toggle`, `Stepper` (pasek przeciągany palcem), `Choice` z równymi przyciskami;
  każda opcja ma widoczny opis. Zastąpiły pola wyboru i suwaki w ustawieniach i w odtwarzaczu.
- Odtwarzacz: sterowanie w stałej siatce, ustawienia ćwiczenia nakładają się na nuty zamiast je ściskać.
- Ustawienia podzielone na tematy (Pianino, Dźwięk i nuty, Wygląd, Ćwiczenie, Źródła utworów, Kopia i informacje);
  przycisk pianina w nagłówku otwiera "Pianino", "Dodaj źródło" w bibliotece otwiera "Źródła utworów".
- Telefon: żaden ekran nie jest szerszy niż 390 px (sprawdzone w emulacji telefonu).
- Publikacja na GitHub Pages przy każdej zmianie w `main` (`.github/workflows/pages.yml`, z testami i `npm run check`).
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

1. Próba z Rolandem FP-30X na komputerze (kabel USB-B do gniazda "USB Computer"): połączenie, opóźnienie, czy klawisze
   i pedał przychodzą poprawnie.
2. Próba Bluetooth z FP-30X na telefonie i komputerze: czy pianino jest na liście, czy połączenie trzyma, opóźnienie
   w porównaniu z kablem. Nie sprawdzono, czy Chrome na Windows łączy się z FP-30X bez parowania w systemie.
3. Próba na telefonie z Androidem: kabel USB-B na USB-C albo hub USB-C z ładowaniem (Power Delivery), żeby telefon
   ładował się w czasie gry.

## Blokery i pytania do właściciela

- Ustawienia ćwiczenia bez wybranego utworu: gdzie je pokazać (domyślne ustawienia w zakładce Ustawienia?).
- Rozbudowa statystyk i wykresów historii: co ma pokazywać.
- Wolna gra: jakie ustawienia ma mieć.
- Ocena ćwiczeń: co jeszcze sprawdzać poza trafieniem w czas (długość trzymania nuty, siła, rytm w trybie czekania).
- Gotowe wyszukiwarki MIDI (Wikimedia Commons, Internet Archive, Mutopia): czy wbudować w aplikację.
- Podpowiedź "Pobieram dźwięk fortepianu" pod głośnością znika po pobraniu i przesuwa to, co pod nią (drobne
  przesunięcie układu).

## Ostatnie sprawdzenia

| Data | Co uruchomiono | Wynik |
|---|---|---|
| 2026-12-11 | `npx vitest run` | 47 testów przechodzi |
| 2026-12-11 | `npm run check`, `npm run build` | 0 błędów, 0 ostrzeżeń; zbudowane |
| 2026-12-11 | Edge (Playwright), emulacja telefonu 390x844 z dotykiem, tablet 820, komputer 1366 | wszystkie zakładki i odtwarzacz bez wychodzenia w bok, przeciąganie paska głośności palcem, przycisk Bluetooth widoczny; Bluetooth bez prawdziwego pianina niesprawdzony |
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
