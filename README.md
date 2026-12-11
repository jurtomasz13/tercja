# Tercja

Aplikacja do nauki gry na pianinie cyfrowym podłączonym kablem USB albo przez Bluetooth. Pokazuje na żywo wciskane klawisze, prowadzi przez
utwory z plików MIDI spadającymi nutami, ocenia grę i zapisuje postępy. Sprawdzana z Roland FP-30X.

Działa w przeglądarce Google Chrome albo Microsoft Edge na komputerze i w Google Chrome na telefonie z Androidem.
Można ją zainstalować jak zwykłą aplikację (ikona na ekranie) i używać bez internetu. Nie działa na iPhonie ani
w Firefoksie na Androidzie, bo te przeglądarki nie czytają urządzeń MIDI.

## Co potrafi

- Podgląd klawiszy na żywo, także pedału, i wolna gra z nagrywaniem do biblioteki.
- Trzy tryby ćwiczenia: "Czekam na Ciebie" (utwór czeka na właściwe klawisze, aplikacja liczy złe klawisze
  i zawahania), "Graj w tempie" (utwór leci, aplikacja ocenia nuty i rytm, im bliżej czasu nuty, tym więcej punktów)
  i "Tylko słuchaj".
- Ćwiczenie jednej ręki, gdy aplikacja gra drugą; zamiana rąk; transpozycja.
- Przewijanie do dowolnego miejsca i taktu, pętla na wybranych taktach, tempo od 25% do 150%, automatyczne
  przyspieszanie po trzech dobrych przejściach pętli z rzędu, metronom i odliczanie.
- Dźwięk utworu, akompaniamentu i własnej partii do włączenia osobno.
- Po utworze: wynik za nuty, za rytm i łączny, medal (80/90/96/100%, tylko w trybie "Graj w tempie") oraz pasek taktów
  z kłopotami z ostatnich podejść i przyciskiem "Ćwicz w pętli".
- Biblioteka: utwory wbudowane, własne pliki `.mid`, wyszukiwarka w Wikimedia Commons i w źródłach, ulubione,
  sortowanie, pobranie każdego utworu jako pliku MIDI.
- Nagrywanie własnych utworów w wolnej grze: tempo, metrum, metronom z odliczaniem, prawa i lewa ręka osobno albo
  razem, wyrównanie do siatki. Nagranie trafia do biblioteki jak każdy inny utwór.
- Postępy: cel w dniach ćwiczenia na tydzień, seria tygodni, minuty dziennie, przy każdym utworze wynik najlepszy,
  zwykły i pierwszy w dniu oraz wykres wyniku i tempa, historia grania.
- Kalibracja opóźnienia, nazwy nut po polsku (C D E F G A H), angielsku albo Do Re Mi, kopia zapasowa do pliku.
- Pięć motywów wyglądu: Studio (jasny, domyślny), Noc, Koncert, Papier i Kontrast dla słabszego wzroku.

## Uruchomienie na komputerze

Potrzebny jest Node.js 24 lub nowszy.

```
npm install
npm run dev
```

Aplikacja działa pod adresem `http://localhost:5173`. Podłącz pianino kablem USB do kwadratowego gniazda (w Rolandzie
"USB Computer", w Yamasze "USB TO HOST"), kliknij "Połącz kablem USB" i zezwól przeglądarce na dostęp do urządzeń
MIDI. Pianino z Bluetooth MIDI (np. Roland FP-30X) łączy się bez kabla: w Ustawieniach kliknij "Połącz przez
Bluetooth" i wybierz pianino z listy.

## Na telefonie

Telefon potrzebuje aplikacji opublikowanej pod adresem `https://` (przeglądarka nie da dostępu do MIDI ze zwykłego
`http://` w sieci domowej). Wersję do publikacji buduje `npm run build`, wynik jest w folderze `dist/` i można go
wystawić na dowolnym hostingu stron statycznych. Repozytorium publikuje ją samo na GitHub Pages po każdej zmianie
w gałęzi `main`: https://jurtomasz13.github.io/tercja/. Otwórz ten adres w Chrome i wybierz "Zainstaluj aplikację".

Pianino łączy się z telefonem przez Bluetooth albo kablem USB-B na USB-C (albo przez przejściówkę OTG). Żeby telefon
ładował się w czasie gry na kablu, potrzebny jest hub USB-C z gniazdem na ładowarkę (Power Delivery).

## Źródła utworów i API

Wyszukiwarka zawsze przegląda pliki MIDI w Wikimedia Commons. Do tego dochodzą źródła dodane w ustawieniach:
serwery zgodne z Song Source API. Każdy może zrobić własne źródło.

- Przewodnik dla integratorów: [public/api/song-source-api.md](public/api/song-source-api.md)
- Kontrakt OpenAPI 3.1: [public/api/openapi.yaml](public/api/openapi.yaml)
- Skrót dla agentów AI: [public/llms.txt](public/llms.txt)
- Przykładowy serwer: [source-server/](source-server/README.md), uruchamiany `npm run source-server`

## Dla programistów

| Co | Polecenie |
|---|---|
| testy | `npm test` |
| sprawdzenie typów | `npm run check` |
| utwory wbudowane | `npm run songs` |
| typy API z kontraktu | `npm run api:types` |

Dokumentacja projektu: `docs/ARCHITEKTURA.md`, `docs/MAPA_KODU.md`, `docs/JAK_DODAC.md`, `docs/KONWENCJE.md`,
`docs/GLOSARIUSZ.md`, `docs/modules/`, decyzje w `docs/adr/`, bieżący stan w `docs/STATUS.md`.

## Licencje

Kod aplikacji: licencja MIT, treść w pliku `LICENSE`.

Dźwięk fortepianu: próbki Splendid Grand Piano (domena publiczna), pobierane przez bibliotekę smplr. Utwory
wbudowane: melodie z domeny publicznej w prostych aranżacjach przygotowanych dla tej aplikacji oraz utwory na
fortepian z [Mutopia Project](https://www.mutopiaproject.org/) z licencją Public Domain. Utwory pobrane z Wikimedia
Commons mają licencję podaną przy pliku w Commons, aplikacja pokazuje ją przy wyniku wyszukiwania.
