# Status: Tercja

Plik stanu projektu. Krótko i aktualnie. To nie jest dziennik, historia jest w git.

- Stan na: 2026-12-11
- Etap / cel bieżący: aplikacja opublikowana na GitHub Pages (https://jurtomasz13.github.io/tercja/), próba na telefonie
  i z Rolandem FP-30X

## Zrobione ostatnio

- Nagrywanie własnych utworów (pierwszy krok z badania `Nagrywanie i komponowanie utworów.md`): przed nagraniem
  tempo, metrum, metronom z odliczaniem i ręka; dogrywanie i nagrywanie od nowa jednej ręki z drugą w tle;
  wyrównanie do siatki; przycięcie do taktu pierwszej nuty; opóźnienie pianina odliczane; plik MIDI z tempem,
  metrum i ścieżką na rękę; niedokończone nagranie przetrwa zamknięcie karty. Przy każdym utworze w bibliotece
  przycisk "Plik MIDI". Odczyt rąk z nazw ścieżek ("Right Hand", "LH", "Lewa ręka").
- Ocena rytmu w trybie "Graj w tempie": okno trafienia jako część uderzenia, punkty częściowe (1 / 0,7 / 0,35),
  osobny wynik za nuty i za rytm. Tryb czekania liczy zawahania. Medal tylko z gry w tempie, przyspieszanie pętli po
  trzech dobrych przejściach z rzędu.
- Po utworze: pasek taktów z kłopotami z ostatnich 5 podejść i przycisk "Ćwicz w pętli" dla najsłabszych taktów;
  po dobrym wyniku w trybie czekania propozycja gry w tempie.
- Postępy: cel w dniach na tydzień zamiast minut dziennie, seria tygodni, wykres dni w tygodniu, przy utworze wynik
  najlepszy, zwykły (mediana 5) i pierwszy w dniu, wykres wyniku i tempa.
- Górny pasek (zakładki albo tytuł utworu z licznikami) da się schować przyciskiem "▴"; zostaje mała karta "▾" na
  środku górnej krawędzi, która go rozwija. Wybór jest zapamiętany.
- Ustawienia ćwiczenia bez otwartego utworu: Ustawienia, Ćwiczenie (tryb, ręce, dźwięk, widok dla każdego utworu).
  Panel pianina mówi, dlaczego nie ma przycisku Bluetooth (przeglądarka bez Bluetooth albo pianino już podłączone).
- Podstawa zmian: badanie aplikacji do nauki gry i prac naukowych, raport w
  `C:\Users\ROPRO\Documents\Programowanie\badania-tercja\reports` (poza repozytorium).
- Połączenie z pianinem przez Bluetooth MIDI (przycisk "Połącz przez Bluetooth", Web Bluetooth) obok kabla USB;
  panel pianina z instrukcjami w `PianoConnection.svelte`. Pianino właściciela to Roland FP-30X.
- Poprawka: najlepszy wynik, medal i wykres utworu liczą się tylko z podejść zagranych do końca (wcześniej
  10 sekund bez błędu dawało 100%).
- Kontrolki w stylu panelu maszyny: `Toggle`, `Stepper` (pasek przeciągany palcem), `Choice` z równymi przyciskami;
  każda opcja ma widoczny opis. Zastąpiły pola wyboru i suwaki w ustawieniach i w odtwarzaczu.
- Odtwarzacz: sterowanie w stałej siatce, ustawienia ćwiczenia nakładają się na nuty zamiast je ściskać.
- Ustawienia podzielone na tematy (Pianino, Dźwięk i nuty, Wygląd, Ćwiczenie, Źródła utworów, Kopia i informacje);
  przycisk pianina w nagłówku otwiera "Pianino", "Dodaj inne źródło" w bibliotece otwiera "Źródła utworów".
- Telefon: żaden ekran nie jest szerszy niż 390 px (sprawdzone w emulacji telefonu).
- Publikacja na GitHub Pages przy każdej zmianie w `main` (`.github/workflows/pages.yml`, z testami i `npm run check`).
- Aplikacja PWA: biblioteka, odtwarzacz z trybami "Czekam na Ciebie", "Graj w tempie" i "Tylko słuchaj", wolna gra
  z nagrywaniem, postępy, ustawienia, kalibracja opóźnienia, kopia zapasowa.
- Song Source API v1: `public/api/openapi.yaml`, przewodnik `public/api/song-source-api.md`, `public/llms.txt`,
  przykładowy serwer w `source-server/` z testem kontraktu.
- Szesnaście utworów wbudowanych w domenie publicznej (`npm run songs`): siedem zapisanych nutami w skrypcie
  i dziewięć z Mutopia Project (menuety z Notatnika Anny Magdaleny Bach, Burgmüller op. 100 nr 1-3, Czajkowski
  op. 39 nr 1 i 16, Czerny op. 821 nr 1). Utwory z Mutopii nie mają jeszcze poziomu trudności.
- Wyszukiwarka utworów zawsze przegląda pliki MIDI w Wikimedia Commons (ponad 7000 plików), obok źródeł dodanych
  w ustawieniach. Szuka w czasie pisania (400 ms po ostatniej literze, od razu pokazuje "Szukam..."); przełączniki
  nad polem wybierają źródła, na start wszystkie są włączone (wybór nie jest zapamiętywany).
- Zapis sesji przy pauzie, wyjściu i schowaniu aplikacji; jedno podejście daje jeden wpis w historii.
- Pięć motywów wyglądu (Studio domyślny, Noc, Koncert, Papier, Kontrast), wybór w ustawieniach.
- Pasek zakładek na telefonie mieści wszystkie cztery zakładki bez przewijania.
- Poprawka: przy ustawionym opóźnieniu tryb "Graj w tempie" nie uznaje już dobrze zagranych nut za pominięte.
- Poprawka: włączona pętla jest widoczna ("Powtarzam takt N") i da się ją wyłączyć; podpowiedź "Zagraj: ..." znika
  z nut już zagranych.

## W toku

- Brak.

## Następne kroki

1. Nagrywanie, drugi krok (decyzja właściciela z 2026-12-11): ekran "Popraw nagranie" w widoku spadających nut
   (zaznaczenie fragmentu, prawa / lewa ręka, usuń, cofnij), linia podziału rąk, lepsza podpowiedź rąk przy
   nagraniu obu naraz, kompozytor i tonacja, zmiana siatki zapisanego nagrania (oryginał jest w
   `origin.original`), odsłuch przed zapisem.
2. Kalibracja opóźnienia na FP-30X przez USB i przez Bluetooth (Ustawienia, Pianino), potem gra w tempie: czy progi
   oceny rytmu (31 / 62 / 125 ms przy 120 uderzeniach na minutę) są do przyjęcia.
3. Próba z Rolandem FP-30X na komputerze (kabel USB-B do gniazda "USB Computer"): połączenie, opóźnienie, czy klawisze
   i pedał przychodzą poprawnie.
4. Próba Bluetooth z FP-30X na telefonie i komputerze: czy pianino jest na liście, czy połączenie trzyma, opóźnienie
   w porównaniu z kablem. Nie sprawdzono, czy Chrome na Windows łączy się z FP-30X bez parowania w systemie.
5. Próba na telefonie z Androidem: kabel USB-B na USB-C albo hub USB-C z ładowaniem (Power Delivery), żeby telefon
   ładował się w czasie gry.

## Blokery i pytania do właściciela

- Kolejne kroki z badania, do decyzji, kiedy robić: osobne ustawienia dla konkretnego utworu, stopniowe wygaszanie podpowiedzi, bogatszy metronom
  (ósemki, akcent, metrum), w wolnej grze metronom i nazwy akordów, tendencja "spieszysz się / spóźniasz" dla taktów.
- Stare ustawienia z celem dziennym w minutach zostają w zapisanych ustawieniach jako nieużywane pole `dailyGoalMin`.
- Poziom trudności dziewięciu utworów z Mutopii (teraz "-", na końcu sortowania "Od łatwych"): jaki poziom 1-5 im
  nadać.
- Podpowiedź "Pobieram dźwięk fortepianu" pod głośnością znika po pobraniu i przesuwa to, co pod nią (drobne
  przesunięcie układu).

## Ostatnie sprawdzenia

| Data | Co uruchomiono | Wynik |
|---|---|---|
| 2026-12-11 | `npx vitest run`, `npm run check`, `npm run build` po nagrywaniu | 73 testy przechodzą, 0 błędów |
| 2026-12-11 | Edge (Playwright), komputer i telefon 390x844: nagranie obu rąk na klawiaturze ekranowej z odliczaniem, nagranie lewej ręki od nowa, odświeżenie strony (nagranie wraca), zapis, pobranie pliku MIDI, otwarcie w odtwarzaczu | plik: 80 BPM, 4/4, ścieżki "Right Hand" kanał 1 i "Left Hand" kanał 2; bez błędów w konsoli, bez przewijania w bok |
| 2026-12-11 | `npx vitest run`, `npm run check`, `npm run build` po dodaniu Wikimedia Commons i utworów z Mutopii | 60 testów przechodzi, 0 błędów |
| 2026-12-11 | Edge (Playwright), telefon 390x844, zbudowana aplikacja: biblioteka, wyszukanie "Bach minuet" w Commons, pobranie | 16 utworów wbudowanych, 4 wyniki z Commons, utwór dodany do biblioteki, bez błędów w konsoli |
| 2026-12-11 | `npx vitest run`, `npm run check` po ocenie rytmu i nowych statystykach | 54 testy przechodzą, 0 błędów |
| 2026-12-11 | Edge (Playwright), telefon 390x844: utwór w trybie "Graj w tempie" bez klawiszy, wyniki, Postępy | okno wyników z paskiem taktów, Postępy bez przewijania w bok (tabela przewija się sama), bez błędów w konsoli |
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
