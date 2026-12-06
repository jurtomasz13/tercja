# Song Source API: jak zrobić własne źródło utworów dla Tercji

Tercja wyszukuje i pobiera utwory MIDI ze źródeł. Źródło to zwykły serwer HTTP, który odpowiada na trzy adresy.
Może je napisać każdy, w dowolnym języku. Użytkownik dodaje źródło w aplikacji (Ustawienia, "Źródła utworów"),
wklejając jego adres bazowy, na przykład `https://nuty.example.org/tercja`.

Pełny, formalny opis jest w pliku [openapi.yaml](openapi.yaml) (OpenAPI 3.1). Ten przewodnik mówi to samo
prościej i z przykładami. Gdy coś się różni, wiąże `openapi.yaml`.

## Trzy adresy

Wszystkie ścieżki dokleja się do adresu bazowego. Obsługiwana jest tylko metoda `GET`.

| Adres | Odpowiedź | Kiedy aplikacja go woła |
|---|---|---|
| `GET /source` | opis źródła (JSON) | przy dodawaniu źródła |
| `GET /songs?q=&page=&pageSize=` | strona wyników (JSON) | po kliknięciu "Szukaj" i "Pokaż więcej" |
| `GET /songs/{id}/midi` | plik MIDI | po kliknięciu "Pobierz" |

### GET /source

```json
{
  "apiVersion": 1,
  "name": "Nuty Pani Ani",
  "description": "Utwory dla uczniów szkoły muzycznej, poziomy 1-3.",
  "homepage": "https://nuty.example.org"
}
```

`apiVersion` musi mieć wartość `1`, a `name` od 1 do 80 znaków. Aplikacja odrzuca źródło z inną wersją.

### GET /songs

Parametry:

- `q`: tekst wyszukiwania, najwyżej 200 znaków; pusty albo brak = wszystkie utwory,
- `page`: numer strony od 1 (domyślnie 1),
- `pageSize`: od 1 do 50 (domyślnie 20).

Jak dopasować `q` do utworów, decyduje źródło. Dobrze jest szukać w tytule, kompozytorze i tagach, bez rozróżniania
wielkości liter i polskich znaków (użytkownicy wpisują "oda do radosci").

```json
{
  "items": [
    {
      "id": "oda-do-radosci",
      "title": "Oda do radości",
      "composer": "Ludwig van Beethoven",
      "difficulty": 1,
      "durationSec": 38.4,
      "tags": ["klasyka", "łatwe"],
      "license": "public-domain"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "total": 1
}
```

Wymagane są tylko `id` i `title`. Pozostałe pola można pominąć albo dać `null`:

| Pole | Typ | Uwagi |
|---|---|---|
| `id` | tekst | 1-100 znaków z zestawu `A-Z a-z 0-9 . _ -`; stały, bo aplikacja po nim rozpoznaje pobrane utwory |
| `title` | tekst | 1-200 znaków |
| `composer` | tekst albo `null` | do 200 znaków |
| `difficulty` | liczba całkowita 1-5 albo `null` | 1 to pierwsze lekcje, 5 to utwory dla zaawansowanych |
| `durationSec` | liczba albo `null` | czas trwania w sekundach przy oryginalnym tempie |
| `tags` | lista tekstów | najwyżej 20, każdy do 40 znaków |
| `license` | tekst albo `null` | najlepiej identyfikator SPDX (`CC-BY-4.0`) albo `public-domain` |

`total` to liczba wszystkich pasujących utworów, nie tylko tych na stronie. Aplikacja pokazuje przycisk "Pokaż
więcej", dopóki pobrała mniej niż `total`.

### GET /songs/{id}/midi

Zwraca plik MIDI (format 0 albo 1) z nagłówkiem `Content-Type: audio/midi`, najwyżej 2 MB.

Jak aplikacja czyta plik:

- Kanał 10 (perkusja) jest pomijany.
- Gdy plik ma dokładnie dwie ścieżki z nutami, wyższa jest prawą ręką, niższa lewą. Najlepiej więc dawać osobną
  ścieżkę na każdą rękę.
- Gdy ścieżek jest jedna albo więcej niż dwie, nuty od środkowego C (C4) w górę są dla prawej ręki.
- Takty wynikają z metrum i tempa zapisanych w pliku. Bez metrum aplikacja przyjmuje 4/4.

## Błędy

Każdy błąd ma odpowiedni kod HTTP i treść w tym formacie:

```json
{ "error": { "code": "not_found", "message": "Nie ma utworu o identyfikatorze \"abc\"." } }
```

`code` jest dla programu (`bad_request`, `not_found`, `internal`), `message` aplikacja pokazuje użytkownikowi,
więc pisz go zrozumiale. Kody: 400 przy złych parametrach, 404 przy nieznanym utworze, 500 przy awarii.

## Wymagania techniczne

- Adres `https://`. Aplikacja przyjmuje `http://` tylko dla `localhost` i `127.0.0.1`, do testów na własnym komputerze.
- Nagłówek `Access-Control-Allow-Origin: *` na każdej odpowiedzi, także na błędach. Bez niego przeglądarka nie
  pozwoli aplikacji przeczytać odpowiedzi. Zapytania `OPTIONS` powinny dostać odpowiedź 204 z tym samym nagłówkiem.
- Odpowiedź w ciągu 15 sekund, inaczej aplikacja uzna źródło za niedostępne.
- JSON w UTF-8. Pola, których aplikacja nie zna, są pomijane, więc można dodawać własne.
- Udostępniaj tylko pliki, do których masz prawa (domena publiczna, wolne licencje albo własne aranżacje).

## Najszybszy start: gotowy serwer z repozytorium

Repozytorium Tercji zawiera działający serwer źródła w jednym pliku: `source-server/server.ts`. Potrzebuje tylko
Node.js 24 lub nowszego, bez instalowania paczek.

1. Przygotuj folder z plikami `.mid` i plikiem `catalog.json`:

   ```json
   {
     "songs": [
       {
         "id": "wlazl-kotek",
         "title": "Wlazł kotek na płotek",
         "composer": "melodia ludowa",
         "difficulty": 1,
         "tags": ["dla dzieci"],
         "license": "public-domain",
         "file": "wlazl-kotek.mid"
       }
     ]
   }
   ```

2. Uruchom: `node source-server/server.ts C:\sciezka\do\folderu` (port zmienisz zmienną `PORT`, nazwę źródła
   zmienną `SOURCE_NAME`).
3. Sprawdź w przeglądarce `http://localhost:8787/songs?q=kotek`.
4. Żeby źródło działało z telefonu, wystaw serwer pod adresem `https://`, na przykład na dowolnym hostingu z Node.js.

## Przykład w Pythonie

Minimalne źródło we Flasku (bez wyszukiwania po polskich znakach i bez stronicowania, dla pokazania kształtu
odpowiedzi):

```python
from flask import Flask, jsonify, request, send_file

app = Flask(__name__)
SONGS = [{"id": "oda", "title": "Oda do radości", "composer": "Ludwig van Beethoven", "file": "oda.mid"}]

@app.after_request
def cors(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response

@app.get("/source")
def source():
    return jsonify(apiVersion=1, name="Moje nuty")

@app.get("/songs")
def songs():
    q = request.args.get("q", "").lower()
    items = [{k: v for k, v in s.items() if k != "file"} for s in SONGS if q in s["title"].lower()]
    return jsonify(items=items, page=1, pageSize=len(items) or 1, total=len(items))

@app.get("/songs/<song_id>/midi")
def midi(song_id):
    song = next((s for s in SONGS if s["id"] == song_id), None)
    if song is None:
        return jsonify(error={"code": "not_found", "message": f"Nie ma utworu {song_id}."}), 404
    return send_file(song["file"], mimetype="audio/midi")
```

## Jak sprawdzić swoje źródło

```
curl -i https://twoj-adres/source
curl -i "https://twoj-adres/songs?q=oda&page=1&pageSize=5"
curl -o test.mid https://twoj-adres/songs/oda/midi
```

W każdej odpowiedzi musi być `Access-Control-Allow-Origin: *`. Potem dodaj źródło w aplikacji: Ustawienia,
"Źródła utworów", "Dodaj źródło". Aplikacja od razu sprawdza `/source` i pokazuje błąd, jeśli coś jest nie tak.

Repozytorium ma też test kontraktu (`source-server/server.test.ts`), który sprawdza przykładowy serwer klientem
aplikacji. Można go użyć jako wzoru dla testów własnego źródła.

## Wersje

To jest wersja 1 protokołu. Zmiana, która zepsułaby istniejące źródła, dostanie nowy numer w `apiVersion`.
Nowe pola opcjonalne mogą dochodzić bez zmiany wersji.
