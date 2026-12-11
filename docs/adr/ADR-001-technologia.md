# ADR-001: Aplikacja webowa (PWA) w TypeScript i Svelte, otwarty protokół źródeł piosenek

- Status: przyjęta
- Data: 2026-12-06
- Decyduje: właściciel

## Kontekst

Aktualizacja 2026-12-11: właściciel ma Rolanda FP-30X, nie Yamahę P-145. Decyzja się nie zmienia. FP-30X
ma gniazdo "USB Computer" (USB typu B, MIDI i dźwięk), osobne gniazdo "USB Memory" na pendrive i Bluetooth MIDI
(roland.com, FP-30X, specyfikacja). Aplikacja łączy się kablem USB (Web MIDI) albo przez Bluetooth MIDI (Web Bluetooth,
pakiety czyta biblioteka web-ble-midi). Web Bluetooth działa w tych samych przeglądarkach co Web MIDI: Chrome i Edge
na komputerze, Chrome na Androidzie (developer.chrome.com, Web Bluetooth).

Wymagania właściciela: aplikacja do nauki gry na pianinie Yamaha P-145, działająca na komputerze z Windows i na
telefonie z Androidem. Pokazuje na żywo wciskane klawisze, prowadzi przez utwory z plików MIDI (kolejne klawisze,
tempo), ma rozbudowane tryby ćwiczenia, ulubione, historię i statystyki. Inni ludzie mają móc pisać integracje
z wyszukiwarką piosenek przez dobrze opisane API. Użytkownik nie zna się na komputerach.

Fakty sprawdzone 2026-12-06:

- P-145 ma złącze USB TO HOST, nie ma Bluetooth MIDI ani gniazd MIDI DIN. Yamaha podłącza Androida kablem
  z przejściówką OTG (strona specyfikacji: uk.yamaha.com, P-145/P-145BT specs; strona aplikacji Rec'n'Share).
- Web MIDI działa w Chrome i Edge na Windows oraz w Chrome na Androidzie, wymaga https. Nie działa w Firefoksie na
  Androidzie ani w Safari (caniuse `midi`, MDN `requestMIDIAccess`). Chrome na Androidzie korzysta z systemowego
  `android.media.midi`, które obsługuje urządzenia USB (kod Chromium `media/midi/midi_manager_android.cc`).
- Biblioteki z rejestru npm: svelte 5.60.2, vite 8.4.1, @tonejs/midi 2.0.28, smplr 1.3.0, idb 8.0.4,
  vite-plugin-pwa 2.0.0, vitest 5.1.2. Wszystkie MIT albo ISC.
- Próbki fortepianu Splendid Grand Piano (ładowane przez smplr) są w domenie publicznej
  (github.com/sfzinstruments/SplendidGrandPiano).

## Decyzja

1. Aplikacja webowa instalowalna (PWA), TypeScript 6 + Svelte 5, budowana Vite 8. Jedna aplikacja na komputer
   i telefon.
2. Dane (biblioteka, ulubione, historia, ustawienia) tylko na urządzeniu, w IndexedDB. Przeniesienie między
   urządzeniami przez plik kopii zapasowej.
3. Wyszukiwarka piosenek korzysta z otwartego protokołu HTTP "Song Source API" (`public/api/openapi.yaml`). Każdy może
   postawić własne źródło; użytkownik dodaje je w aplikacji, wklejając adres. Repozytorium zawiera przykładowy serwer
   źródła (`source-server/`).
4. Części: rysowanie nut i klawiatury własnym kodem na Canvas 2D, pliki MIDI przez @tonejs/midi, dźwięk przez smplr,
   wykresy własne w SVG, opis API w OpenAPI 3.1 z przewodnikiem `.md` i plikiem `llms.txt`.

## Konsekwencje

- Na telefonie aplikacja musi być otwierana z adresu https (na komputerze wystarczy `localhost`).
- Nie działa na iPhonie ani w Firefoksie na Androidzie. Aplikacja mówi to wprost, gdy przeglądarka nie ma Web MIDI.
- Nie ma kont ani synchronizacji. Dane giną po wyczyszczeniu danych przeglądarki, dlatego jest kopia zapasowa.
- Źródła piosenek muszą działać po https i wysyłać nagłówki CORS (wyjątek: `localhost`).

## Rozważone warianty

| Wariant | Za | Przeciw |
|---|---|---|
| Aplikacja webowa (wybrana) | jedna aplikacja na PC i telefon, instalacja z linku, gotowy dźwięk i grafika w przeglądarce | brak iPhone'a i Firefoksa na Androidzie, wymaga https |
| Flutter (flutter_midi_command 1.4.0, BSD) | natywne APK i .exe | dwa pliki instalacyjne, Android SDK, więcej pracy przy dźwięku |
| Kotlin Multiplatform (ktmidi, MIT) | natywna | najmniej gotowych elementów, najdłuższa droga |
| Centralny serwer piosenek | jedno miejsce z utworami | hosting, koszty, pilnowanie praw autorskich |
| Wtyczki w JavaScript | elastyczne | obcy kod działa w aplikacji użytkownika |
| Konto z synchronizacją | dane na wielu urządzeniach | serwer, baza, dane osobowe |
