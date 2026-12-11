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
| tryb "Graj w tempie" | `flow` | utwór leci, aplikacja ocenia nuty i rytm | |
| tryb "Słuchaj" | `listen` | aplikacja gra sama, bez oceny | |
| akord do zagrania | `NoteGroup` | nuty ćwiczonych rąk zaczynające się (prawie) razem | |
| trafienie | `hit` | dobra nuta we właściwym czasie | |
| pominięta nuta | `miss` | nuta, której nie zagrano w oknie czasowym | |
| zły klawisz | `wrong` | wciśnięty klawisz, którego nie było w nutach | |
| nuty (wynik za nuty) | `accuracy` | ułamek 0..1: trafione przez wszystkie ocenione, wzór w `src/practice/score.ts` | w interfejsie w procentach |
| rytm (wynik za rytm) | `rhythm` | średnia punktów za czas trafionych nut | tylko w trybie "Graj w tempie" |
| wynik | `score` | punkty za czas trafionych nut przez wszystkie ocenione; w trybie czekania równy wynikowi za nuty | |
| punkty za czas | `timingCredit`, `TIMING_CREDIT` | 1, 0,7 albo 0,35 punktu za trafienie zależnie od stopnia | |
| stopień trafienia | `TimingGrade` | `exact` (dokładnie), `good` (trochę za wcześnie / za późno), `edge` (na granicy) | |
| okno czasowe | `GRADE_BEAT_FRACTION`, `windowSec` | o jaką część uderzenia nuta może minąć się z czasem i dostać dany stopień | 30-250 ms |
| zawahanie | `hesitations` | akord, na który utwór w trybie czekania stał dłużej niż jedno uderzenie | |
| takty z kłopotem | `troubleMeasures` | takty z błędem, pominiętą nutą, nutą na granicy okna albo zawahaniem | |
| medal | `Medal` | `bronze`, `silver`, `gold`, `perfect` według wyniku w trybie "Graj w tempie" | |
| pozycja w utworze | `position` | bieżący czas utworu w sekundach | |
| tempo | `speed` | mnożnik tempa, 1 = oryginał | w interfejsie w procentach |
| pętla | `Loop` | fragment od-do powtarzany w kółko | |
| przyspieszanie | `speedUp` | po trzech dobrych przejściach pętli z rzędu tempo rośnie o 5 punktów | |
| odliczanie | `countIn` | jeden takt metronomu przed startem | |
| opóźnienie | `latencyMs`, `inputLatencySec` | poprawka czasu klawiszy z pianina | ustawiana kalibracją; silnik dostaje ją w sekundach |
| sesja ćwiczenia | `Session` | jedno podejście do utworu zapisane w historii | |
| seria tygodni | `weekStreak` | liczba kolejnych tygodni ze spełnionym celem | |
| cel tygodniowy | `weeklyGoalDays` | ile dni w tygodniu chcesz ćwiczyć | |
| wynik zwykły | `typicalScore` | środkowy wynik z 5 ostatnich ukończonych podejść w tempie | w interfejsie "Zwykle" |
| pierwsze podejście dnia | `firstOfDayScore` | wynik pierwszego ukończonego podejścia w tempie danego dnia | |
| źródło piosenek | `SongSource` | serwer zgodny z Song Source API | |
| katalog utworów | `SongCatalog` | wszystko, co przeszukuje wyszukiwarka: Wikimedia Commons i dodane źródła | |
| utwór wbudowany | `builtin` | utwór dostarczony z aplikacją | |
| nagranie | `recording`, `Recording` | własna gra zapisana w wolnej grze: tempo, metrum, nuty obu rąk przed wyrównaniem | |
| przejście nagrania | `Pass`, `PassHands` | jedno nagrywanie obu rąk albo jednej ręki; kolejne przejście zastępuje nuty swojej ręki | |
| wyrównanie do siatki | `Grid`, `alignedNotes` | przesunięcie nut na najbliższą ćwierćnutę, ósemkę albo szesnastkę | w interfejsie "Wyrównanie do siatki" |
| kopia zapasowa | `Backup` | plik JSON z całymi danymi aplikacji | |
| nazwy nut | `NoteNaming` | `polish` (C D E F G A H), `english` (B), `solfege` (Do Re Mi) | |
| motyw | `Theme` | zestaw kolorów i krojów pisma: `studio`, `night` (Noc), `concert` (Koncert), `paper` (Papier), `contrast` (Kontrast) | |
| połączenie Bluetooth | `bluetooth`, `connectBluetooth`, `bluetoothPiano` | pianino wysyła klawisze bez kabla (Bluetooth MIDI) | wybór z listy przeglądarki |
| schowany górny pasek | `topBarHidden`, `TopBarToggle` | pasek z zakładkami albo z tytułem utworu zwinięty do małej karty u góry ekranu | jedno ustawienie dla obu pasków |
| scena | `stage` | ciemne pole odtwarzacza ze spadającymi nutami | klasa CSS `on-stage` |
