# Konwencje tego projektu

Tylko ustalenia specyficzne dla projektu. Zasady ogólne są w `~/.claude/CLAUDE.md` i `~/.claude/rules/`, nie
powtarzaj ich tutaj.

## Wybrane biblioteki i wzorce (jedno rozwiązanie na jedną rzecz)

| Do czego | Używamy (wersja, licencja) | Nie używamy | ADR |
|---|---|---|---|
| interfejs | Svelte 5.60.2 (MIT), runy, bez routera (stan ekranu w `App.svelte`) | SvelteKit, React | ADR-001 |
| język | TypeScript 6.0.3 (Apache-2.0), `strict` | TypeScript 7 (svelte-check go jeszcze nie obsługuje) | ADR-001 |
| budowanie | Vite 8.4.1 (MIT), vite-plugin-pwa 2.0.0 (MIT) | ręczny service worker | ADR-001 |
| czytanie i zapis MIDI | @tonejs/midi 2.0.28 (MIT) | midi-file, własny parser | ADR-001 |
| dźwięk fortepianu | smplr 1.3.0 (MIT), `SplendidGrandPiano` z `CacheStorage` | Tone.js, soundfont-player | ADR-001 |
| dane | idb 8.0.4 (ISC), tylko przez `src/library/db.ts` | localStorage, Dexie | ADR-001 |
| pakiety Bluetooth MIDI | web-ble-midi 0.1.0 (MIT), tylko `BLEMIDIStreamParser` i stałe UUID; połączenie własne w `src/midi/midiAccess.svelte.ts`, typy @types/web-bluetooth 0.0.22 (MIT) | klasa `BLEMIDIDevice` z tej biblioteki (jej błędy nie dają się przechwycić i pokazać po polsku), własny parser | ADR-001 |
| wykresy | własne SVG w `src/ui/components/BarChart.svelte` i `LineChart.svelte` | biblioteki wykresów | ADR-001 |
| rysowanie nut i klawiatury | Canvas 2D w `src/ui/components/PianoCanvas.svelte` | WebGL, DOM na każdy klawisz | ADR-001 |
| błędy | `AppError` z polskim komunikatem (`src/shared/appError.ts`), pokazywany przez `reportError` | `alert`, ciche łapanie | |
| typy API źródeł | generowane z `public/api/openapi.yaml` poleceniem `npm run api:types` | ręcznie pisane typy | |
| testy i asercje | Vitest 5.1.2 (MIT), środowisko `node`, plik `*.test.ts` obok testowanego | jsdom, testy komponentów | |

Uwaga o bezpieczeństwie: `npm audit` zgłasza podatności średniej wagi w `glob` i `minimatch`, które przychodzą
z `workbox-build` (część vite-plugin-pwa). Działają tylko przy budowaniu na komputerze programisty, nie trafiają do
aplikacji. Poprawka wymagałaby cofnięcia vite-plugin-pwa do 1.1.0.

## Nazewnictwo specyficzne

- Pliki komponentów Svelte: PascalCase (`PianoCanvas.svelte`); ekrany kończą się na `Screen`.
- Moduły ze stanem reaktywnym (runy poza komponentem) mają rozszerzenie `.svelte.ts`.
- Czas w utworze zawsze w sekundach (`position`, `start`, `duration`), czas rzeczywisty w milisekundach
  z `performance.now()`, daty jako znacznik ms (`Date.now()`).
- Teksty w interfejsie po polsku, cudzysłowy proste `"..."` w całym projekcie.

## Wyjątki od zasad globalnych i rozstrzygnięcia właściciela

Sprawy opisanej tutaj sesje nie zgłaszają ponownie.

| Zasada / pytanie | Rozstrzygnięcie | Dlaczego | Data |
|---|---|---|---|
| technologia, dane, API | aplikacja webowa, dane na urządzeniu z kopią, otwarty protokół źródeł (ADR-001) | wybór właściciela | 2026-12-06 |
| `rules/typescript-svelte.md`: jedna warstwa z cache do API | `src/library/sourceClient.ts` i `commonsClient.ts` bez cache i deduplikacji | zapytania do źródeł padają tylko po kliknięciu "Szukaj" albo "Pobierz" | 2026-12-06 |
| publikacja | GitHub Pages z gałęzi `main` przez `.github/workflows/pages.yml` | zgoda właściciela, darmowe, repozytorium publiczne | 2026-12-11 |
| pianino przez Bluetooth | przycisk w aplikacji (Web Bluetooth), nie aplikacja pomocnicza | prostsze dla użytkownika, wybór właściciela | 2026-12-11 |
| wygląd kontrolek | styl panelu maszyny (HMI): `Toggle`, `Stepper`, `Choice`, każda opcja z widocznym opisem | prośba właściciela: zwykłe pola wyboru wyglądały źle i nie mówiły, co robią | 2026-12-11 |
| ocena rytmu | punkty za czas jako część uderzenia (1/16, 1/8, 1/4 uderzenia, 30-250 ms), jeden poziom surowości | rekomendacja badania, wybór właściciela; wybór "łagodna / zwykła / surowa" rozważyć po kilku tygodniach używania | 2026-12-11 |
| medal | najlepszy wynik z trybu "Graj w tempie" zagranego do końca; wykres i opis postępu też pokazują wynik zwykły (mediana 5 ostatnich) | wybór właściciela | 2026-12-11 |
| tryb "Czekam na Ciebie" a medal | nie liczy się do medalu; pokazuje wynik za nuty, złe klawisze i zawahania | rytm nie jest w nim sprawdzany; wybór właściciela | 2026-12-11 |
| ustawienia ćwiczenia bez utworu | w Ustawienia, Ćwiczenie ten sam `PracticeSettings` bez odtwarzacza: tryb, ręce, dźwięk i widok dla każdego utworu; transpozycja i zamiana rąk tylko przy utworze | wybór właściciela, mimo że badane aplikacje trzymają te ustawienia tylko w odtwarzaczu | 2026-12-11 |
| cel ćwiczenia | liczba dni w tygodniu (domyślnie 4), seria liczona w tygodniach, minuty tylko jako informacja | badania nie wskazują dziennej liczby minut, zerwana seria dzienna zniechęca; wybór właściciela | 2026-12-11 |
| utwory z internetu | wyszukiwarka zawsze przegląda Wikimedia Commons; utwory z Mutopia Project są wbudowane (pobierane przy `npm run songs`), tylko z licencją Public Domain | wybór właściciela: "niech będą oba źródła"; Mutopia nie pozwala na zapytania ze stron | 2026-12-11 |
| wysyłanie zmian | sprawdzone zmiany idą od razu do `main` na GitHubie, bez pytania; operacje nieodwracalne (nadpisanie historii) dalej za zgodą | zgoda właściciela | 2026-12-11 |
| nagrywanie: metronom | domyślnie włączony z odliczaniem jednego taktu; bez metronomu nagrywanie rusza z pierwszym klawiszem, takty są umowne, bez wyrównania | rekomendacja badania (zgadywanie tempa po nagraniu jest zawodne), wybór właściciela | 2026-12-11 |
| nagrywanie: ręce | domyślnie obie naraz z podziałem na środkowym C, potem "Dograj"/"Nagraj od nowa" dla każdej ręki z drugą ręką w tle | wybór właściciela | 2026-12-11 |
| nagrywanie: wyrównanie | domyślnie do ósemek, z wyborem brak / 1/4 / 1/8 / 1/16 przed zapisem | wybór właściciela | 2026-12-11 |
| nagrywanie: oryginał | w bibliotece obok pliku MIDI zostaje nagranie przed wyrównaniem (`origin.original`) | żeby później dało się zmienić siatkę; wybór właściciela | 2026-12-11 |
| nagrywanie: edytor | ekran "Popraw nagranie" w drugim kroku, najpierw tylko dla własnych nagrań | wybór właściciela | 2026-12-11 |
| nagrywanie: plik MIDI | ścieżki "Right Hand" (kanał 1) i "Left Hand" (kanał 2); Tercja czyta ręce także z polskich nazw | plik trafia do innych programów; wybór właściciela | 2026-12-11 |
| przykładowy serwer źródła | `source-server/` ma własną funkcję normalizacji tekstu do wyszukiwania zamiast importu z `src/` | serwer ma dać się skopiować i uruchomić bez reszty repozytorium; import typów znika przy uruchomieniu | 2026-12-06 |

## Polecenia

| Co | Polecenie |
|---|---|
| instalacja | `npm install` |
| uruchomienie lokalne | `npm run dev` (adres `http://localhost:5173`) |
| budowanie | `npm run build` (wynik w `dist/`) |
| sprawdzenie typów | `npm run check` |
| testy | `npm test` albo `npx vitest run src/practice` dla jednego katalogu |
| utwory wbudowane | `npm run songs` (generuje `public/songs/`) |
| typy API źródeł | `npm run api:types` |
| przykładowy serwer źródła | `npm run source-server` (adres `http://localhost:8787`) |
