# Moduł: practice (z modelem utworu z `song`)

## Odpowiedzialność

Ocenia grę ucznia na tle utworu i prowadzi utwór na ekranie: przesuwa czas, gra akompaniament i metronom, zapisuje
sesję. Obejmuje też wolną grę z nagrywaniem i kalibrację opóźnienia.

## Czego ten moduł NIE robi

Nie rysuje (to `ui/components/PianoCanvas.svelte`), nie czyta Web MIDI (to `midi`), nie zapisuje utworów (to `library`).

## Publiczny kontrakt

| Element | Rodzaj | Opis |
|---|---|---|
| `PracticeEngine` | klasa, czysta logika | `advance(realDtSec)`, `press(pitch, at)`, `seek`, `setLoop`, `expectedNotes`, `summary` |
| `Player` | klasa ze stanem Svelte | jeden utwór na ekranie: `play`, `pause`, `seek`, `setLoop`, `setSpeed`, `reconfigure`, `restart`, `dispose` |
| `FreePlay` | klasa ze stanem Svelte | czas wolnej gry, `startRecording`, `stopRecording` (bajty MIDI) |
| `accuracy`, `medalFor` | funkcje | reguły oceny |
| `estimateLatency` | funkcja | wynik kalibracji |

## Jak działa ocena

- Czas utworu (`position`) jest w sekundach utworu; tempo (`speed`) przelicza go na czas rzeczywisty.
- "Czekam na Ciebie" (`wait`): nuty ćwiczonych rąk zaczynające się w odstępie do 50 ms tworzą akord. Utwór staje na
  akordzie, dopóki nie padną wszystkie jego klawisze, w dowolnej kolejności. Klawisz można nacisnąć do 0,3 s
  (czasu rzeczywistego) przed akordem. Inny klawisz to "zły klawisz"; powtórzony klawisz akordu jest pomijany.
- "Graj w tempie" (`flow`): nuta liczy się, gdy jej klawisz padnie najwyżej 0,15 s przed albo po niej (czas
  rzeczywisty, więc przy wolnym tempie okno w czasie utworu jest węższe). Każda nuta liczy się raz, wybierana jest
  najbliższa. Nuta bez klawisza po minięciu okna jest pominięta. Trafienie dalej niż 0,06 s od nuty jest liczone jako
  za wcześnie albo za późno.
- "Tylko słuchaj" (`listen`): bez oceny, sesja nie trafia do historii.
- Pętla: po dojściu do końca pętli silnik wraca na jej początek, nuty pętli są oceniane od nowa, sumy rosną dalej.
  Z przyspieszaniem tempo rośnie o 5 punktów po przejściu pętli z wynikiem co najmniej 90%, najwyżej do 100%.
- Słabe takty: trzy takty z największą liczbą pominiętych nut i złych klawiszy.
- Opóźnienie z ustawień jest odejmowane od czasu klawiszy z pianina (nie z ekranu). W trybie "Graj w tempie" nuta
  czeka o tyle dłużej, zanim zostanie uznana za pominiętą (`inputLatencySec`).

## Zależności

- Używa: `song`, `midi/keyInput`, `audio`, `progress/sessions`, `settings`.
- Używany przez: `ui/screens/PlayerScreen.svelte`, `FreePlayScreen.svelte`, `LatencyCalibration.svelte`.

## Gdzie co dodawać w tym module

| Rzecz | Katalog / plik | Wzorzec |
|---|---|---|
| nowa reguła oceny | `src/practice/engine.ts` albo `score.ts` | `pressFlowing`, `accuracy` |
| nowy tryb ćwiczenia | `PracticeMode` w `engine.ts`, opcja w `PracticeSettings.svelte`, `SessionMode` | tryb `wait` |
| nowe ustawienie ćwiczenia | `PracticePreferences` w `settings.svelte.ts`, `PracticeSettings.svelte` | `metronome` |

## Testy

`npx vitest run src/practice src/song`. Dane testowe utworu: `src/song/testing.ts`.
