# Moduł: practice (z modelem utworu z `song`)

## Odpowiedzialność

Ocenia grę ucznia na tle utworu i prowadzi utwór na ekranie: przesuwa czas, gra akompaniament i metronom, zapisuje
sesję. Obejmuje też wolną grę, nagrywanie i kalibrację opóźnienia.

## Czego ten moduł NIE robi

Nie rysuje (to `ui/components/PianoCanvas.svelte`), nie czyta Web MIDI (to `midi`), nie zapisuje utworów (to `library`).

## Publiczny kontrakt

| Element | Rodzaj | Opis |
|---|---|---|
| `PracticeEngine` | klasa, czysta logika | `advance(realDtSec)`, `press(pitch, at)`, `seek`, `setLoop`, `expectedNotes`, `summary` |
| `Player` | klasa ze stanem Svelte | jeden utwór na ekranie: `play`, `pause`, `seek`, `setLoop`, `setSpeed`, `reconfigure`, `restart`, `dispose` |
| `FreePlay` | klasa ze stanem Svelte | czas wolnej gry zapisywany w historii |
| `Recorder` | klasa ze stanem Svelte | jedno przejście nagrania: `start(setup, background)`, `stop()` zwraca nuty i pedał; odliczanie, metronom i druga ręka w tle |
| `accuracy`, `rhythm`, `score`, `medalFor` | funkcje | reguły oceny (`score.ts`) |
| `estimateLatency` | funkcja | wynik kalibracji |

## Jak działa ocena

- Czas utworu (`position`) jest w sekundach utworu; tempo (`speed`) przelicza go na czas rzeczywisty.
- "Czekam na Ciebie" (`wait`): nuty ćwiczonych rąk zaczynające się w odstępie do 50 ms tworzą akord. Utwór staje na
  akordzie, dopóki nie padną wszystkie jego klawisze, w dowolnej kolejności. Klawisz można nacisnąć do 0,3 s
  (czasu rzeczywistego) przed akordem. Inny klawisz to "zły klawisz"; powtórzony klawisz akordu jest pomijany.
- "Graj w tempie" (`flow`): okno trafienia to część uderzenia w bieżącym tempie, ograniczona do 30-250 ms czasu
  rzeczywistego. Trafienie do 1/16 uderzenia od nuty jest "dokładne" (1 punkt), do 1/8 "trochę za wcześnie / za
  późno" (0,7), do 1/4 "na granicy" (0,35). Przy 120 uderzeniach na minutę to 31, 62 i 125 ms. Każda nuta liczy się
  raz, wybierana jest najbliższa. Nuta bez klawisza po minięciu okna jest pominięta.
- Wynik: nuty (trafione przez ocenione), rytm (średnie punkty za czas trafionych) i wynik łączny (punkty przez
  ocenione, czyli nuty razy rytm). W trybie czekania wynik równa się wynikowi za nuty. Wpisy historii sprzed oceny
  rytmu nie mają punktów za czas i są liczone tak samo jak tryb czekania.
- Zawahanie (tryb czekania): utwór stał na akordzie dłużej niż jedno uderzenie w bieżącym tempie.
- "Tylko słuchaj" (`listen`): bez oceny, sesja nie trafia do historii.
- Pętla: po dojściu do końca pętli silnik wraca na jej początek, nuty pętli są oceniane od nowa, sumy rosną dalej.
  Z przyspieszaniem tempo rośnie o 5 punktów po trzech przejściach pętli z rzędu z wynikiem co najmniej 90%,
  najwyżej do 100%.
- Takty z kłopotem: takty z pominiętą nutą, złym klawiszem, trafieniem na granicy okna albo zawahaniem. Zapisują się
  w sesji; pasek taktów po utworze liczy je z 5 ostatnich ukończonych podejść.
- Opóźnienie z ustawień jest odejmowane od czasu klawiszy z pianina (nie z ekranu). W trybie "Graj w tempie" nuta
  czeka o tyle dłużej, zanim zostanie uznana za pominiętą (`inputLatencySec`).

## Jak działa nagrywanie

- Przed nagraniem: tempo (ćwierćnuty na minutę), metrum (2/4, 3/4, 4/4, 6/8), metronom z odliczaniem i ręka
  (obie, prawa, lewa). Ostatni wybór zostaje w `settings.recording`.
- Z metronomem albo przy dogrywaniu drugiej ręki najpierw jest jeden takt odliczania. Czas 0 to pierwsze mocne
  uderzenie po odliczaniu, nuty zagrane w czasie odliczania mają czas ujemny (przedtakt). Bez metronomu i bez
  drugiej ręki czas 0 to pierwszy klawisz, a takty są umowne.
- Od czasu klawisza z pianina odejmowane jest opóźnienie z ustawień, tak samo jak w ocenie (`intendedTime` w
  `latency.ts`).
- Przejście "obie ręce" dzieli nuty na środkowym C. Przejście jednej ręki zastępuje tylko jej nuty, a druga ręka gra
  w tle. Pedał z nowego przejścia zastępuje stary tylko wtedy, gdy był w nim wciśnięty (`addPass` w `song/recording.ts`).
- Zapis: nuty wyrównane do siatki (ćwierćnuty, ósemki, szesnastki albo bez wyrównania; bez metronomu nigdy), każda
  co najmniej jeden krok siatki (bez wyrównania 50 ms). Ten sam klawisz tej samej ręki kończy się tam, gdzie zaczyna
  się następny; naciśnięcia bliższe niż najkrótsza nuta liczą się jako jedno i zostaje dłuższa nuta. Utwór zaczyna
  się od taktu pierwszej nuty; nuta zagrana do trzydziestodwójki przed mocnym uderzeniem należy do taktu, który się
  tam zaczyna, a przedtakt z szesnastki zostaje w takcie przed nim.
- Plik MIDI: tempo i metrum w pierwszej ścieżce, potem ścieżka "Right Hand" na kanale 1 i "Left Hand" na kanale 2,
  pedał na obu. W bibliotece obok pliku zostaje nagranie przed wyrównaniem (`origin.original`), a niedokończone
  nagranie czeka w magazynie `drafts`, dopóki nie trafi do biblioteki albo nie zostanie wyrzucone.

## Zależności

- Używa: `song`, `midi/keyInput`, `audio`, `progress/sessions`, `settings`.
- Używany przez: `ui/screens/PlayerScreen.svelte`, `FreePlayScreen.svelte`, `RecordingPanel.svelte`,
  `LatencyCalibration.svelte`.

## Gdzie co dodawać w tym module

| Rzecz | Katalog / plik | Wzorzec |
|---|---|---|
| nowa reguła oceny | `src/practice/engine.ts` albo `score.ts` | `pressFlowing`, `accuracy` |
| nowy tryb ćwiczenia | `PracticeMode` w `engine.ts`, opcja w `PracticeSettings.svelte`, `SessionMode` | tryb `wait` |
| nowe ustawienie ćwiczenia | `PracticePreferences` w `settings.svelte.ts`, `PracticeSettings.svelte` | `metronome` |

## Testy

`npx vitest run src/practice src/song`. Dane testowe utworu: `src/song/testing.ts`.
