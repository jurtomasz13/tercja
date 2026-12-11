# Glosariusz: pojęcia PL ↔ identyfikatory w kodzie

Identyfikatory w kodzie są po angielsku. Nowe pojęcie dopisz tutaj, zanim użyjesz go w kodzie.
Jedno pojęcie = jeden identyfikator w całym projekcie (bez synonimów).

| Pojęcie (PL) | Identyfikator (EN) | Znaczenie w dziedzinie | Uwagi |
|---|---|---|---|
| utwór, piosenka | `Song`, `SongRecord` | utwór gotowy do grania (`Song`) i jego zapis w bibliotece (`SongRecord`) | |
| nuta | `SongNote` | jeden dźwięk utworu: wysokość, początek, czas trwania, ręka | czasy w sekundach utworu |
| wysokość dźwięku | `pitch` | numer klawisza MIDI, 21 (A0) do 108 (C8) | |
| ręka | `Hand` | `left` albo `right` | |
| ćwiczone ręce | `HandsChoice` | `both`, `left`, `right` | |
| takt | `measure` | numer taktu, liczony od 0 | w interfejsie od 1 |
| miara (uderzenie) | `beat` | początek kolejnej miary, do metronomu | |
| tryb "Czekam na Ciebie" | `wait` | utwór stoi, dopóki nie zagrasz wszystkich nut akordu | |
| tryb "Graj w tempie" | `flow` | utwór leci, aplikacja liczy trafienia | |
| tryb "Słuchaj" | `listen` | aplikacja gra sama, bez oceny | |
| akord do zagrania | `NoteGroup` | nuty ćwiczonych rąk zaczynające się (prawie) razem | |
| trafienie | `hit` | dobra nuta we właściwym czasie | |
| pominięta nuta | `miss` | nuta, której nie zagrano w oknie czasowym | |
| zły klawisz | `wrong` | wciśnięty klawisz, którego nie było w nutach | |
| dokładność | `accuracy` | ułamek 0..1, wzór w `src/practice/score.ts` | w interfejsie w procentach |
| medal | `Medal` | `bronze`, `silver`, `gold`, `perfect` według dokładności | |
| okno czasowe | `TIMING_WINDOW_SEC` | o ile sekund wcześniej lub później nuta jeszcze się liczy | |
| pozycja w utworze | `position` | bieżący czas utworu w sekundach | |
| tempo | `speed` | mnożnik tempa, 1 = oryginał | w interfejsie w procentach |
| pętla | `Loop` | fragment od-do powtarzany w kółko | |
| przyspieszanie | `speedUp` | po udanym przejściu pętli tempo rośnie o 5 punktów | |
| odliczanie | `countIn` | jeden takt metronomu przed startem | |
| opóźnienie | `latencyMs`, `inputLatencySec` | poprawka czasu klawiszy z pianina | ustawiana kalibracją; silnik dostaje ją w sekundach |
| sesja ćwiczenia | `Session` | jedno podejście do utworu zapisane w historii | |
| seria | `streak` | liczba kolejnych dni z ćwiczeniem | |
| cel dzienny | `dailyGoalMin` | minuty ćwiczenia na dzień | |
| słabe takty | `weakMeasures` | takty z największą liczbą błędów | |
| źródło piosenek | `SongSource` | serwer zgodny z Song Source API | |
| utwór wbudowany | `builtin` | utwór dostarczony z aplikacją | |
| nagranie | `recording` | własna gra zapisana w wolnej grze | |
| kopia zapasowa | `Backup` | plik JSON z całymi danymi aplikacji | |
| nazwy nut | `NoteNaming` | `polish` (C D E F G A H), `english` (B), `solfege` (Do Re Mi) | |
| motyw | `Theme` | zestaw kolorów i krojów pisma: `studio`, `night` (Noc), `concert` (Koncert), `paper` (Papier), `contrast` (Kontrast) | |
| połączenie Bluetooth | `bluetooth`, `connectBluetooth`, `bluetoothPiano` | pianino wysyła klawisze bez kabla (Bluetooth MIDI) | wybór z listy przeglądarki |
| scena | `stage` | ciemne pole odtwarzacza ze spadającymi nutami | klasa CSS `on-stage` |
