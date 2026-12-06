# Przykładowe źródło utworów

Serwer zgodny z Song Source API v1 (`public/api/openapi.yaml`). Udostępnia folder z plikami MIDI, opisanymi w pliku
`catalog.json`. Jest w jednym pliku i potrzebuje tylko Node.js 24 lub nowszego, bez instalowania paczek, więc można
go skopiować i uruchomić osobno.

## Uruchomienie

```
node source-server/server.ts                 # utwory wbudowane z public/songs, port 8787
node source-server/server.ts D:\moje-nuty     # własny folder
```

Zmienne środowiskowe: `PORT` (domyślnie 8787), `SOURCE_NAME` (nazwa źródła widoczna w aplikacji).

Z katalogu projektu to samo robi `npm run source-server`.

## Format `catalog.json`

```json
{
  "songs": [
    {
      "id": "oda-do-radosci",
      "title": "Oda do radości",
      "composer": "Ludwig van Beethoven",
      "difficulty": 1,
      "durationSec": 38.4,
      "tags": ["klasyka"],
      "license": "public-domain",
      "file": "oda-do-radosci.mid"
    }
  ]
}
```

Pola poza `file` mają te same zasady co `SongSummary` w opisie API. `file` to nazwa pliku w tym samym folderze
(litery, cyfry, `.`, `_`, `-`, rozszerzenie `.mid` albo `.midi`). Serwer wczytuje katalog przy starcie, więc po
zmianie trzeba go uruchomić ponownie.

## Test

`source-server/server.test.ts` uruchamia serwer i sprawdza go klientem z aplikacji (`npm test`).
