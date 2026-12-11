// Generates the songs shipped with the app: public/songs/*.mid and public/songs/catalog.json.
// Two kinds of songs:
// - written here in a short notation: melodies are public domain, accompaniments are simple arrangements for this app;
//   "C4:1" is a note and its length in quarter notes, "C3+E3:2" a chord, "r:1" a rest, "|" a bar line;
// - piano pieces from the Mutopia Project, downloaded here because its server does not allow calls from web pages.
import { writeFileSync } from 'node:fs';
import tonejsMidi from '@tonejs/midi';

// @tonejs/midi is published as CommonJS, so Node offers it only as a default export.
const { Midi } = tonejsMidi;

interface SongDefinition {
  id: string;
  title: string;
  composer: string;
  difficulty: number;
  tags: string[];
  bpm: number;
  timeSignature: [number, number];
  right: string;
  left: string;
}

interface MutopiaPiece {
  id: string;
  /** Folder under https://www.mutopiaproject.org/ftp/; the .mid and .rdf files inside are named after its last part. */
  path: string;
  title: string;
  composer: string;
  tags: string[];
}

const PPQ = 480;
const MUTOPIA_FTP = 'https://www.mutopiaproject.org/ftp';
/** Only public domain pieces ship with the app, so no attribution has to travel with them. */
const MUTOPIA_PUBLIC_DOMAIN = 'Public Domain';
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function pitchOf(name: string): number {
  const match = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!match) throw new Error(`Bad note name: ${name}`);
  const [, letter, accidental, octave] = match;
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return (Number(octave) + 1) * 12 + STEPS[letter!]! + shift;
}

function addPart(midi: InstanceType<typeof Midi>, name: string, notation: string): number {
  const track = midi.addTrack();
  track.name = name;
  let ticks = 0;
  for (const token of notation.split(/\s+/).filter((t) => t && t !== '|')) {
    const [notes, length] = token.split(':');
    const durationTicks = Math.round(Number(length) * PPQ);
    if (!Number.isFinite(durationTicks) || durationTicks <= 0) throw new Error(`Bad length in ${token}`);
    if (notes !== 'r') {
      for (const note of notes!.split('+')) track.addNote({ midi: pitchOf(note), ticks, durationTicks, velocity: 0.7 });
    }
    ticks += durationTicks;
  }
  return ticks;
}

function preludeInC(): { right: string; left: string } {
  const bars = [
    ['C3', 'E3', 'G3 C4 E4'],
    ['C3', 'D3', 'A3 D4 F4'],
    ['B2', 'D3', 'G3 D4 F4'],
    ['C3', 'E3', 'G3 C4 E4'],
    ['C3', 'E3', 'A3 E4 A4'],
    ['C3', 'D3', 'F#3 A3 D4'],
    ['B2', 'D3', 'G3 D4 G4'],
    ['B2', 'C3', 'E3 G3 C4'],
  ];
  const halfBar = (figure: string) => {
    const notes = figure.split(' ').map((note) => `${note}:0.25`).join(' ');
    return `r:0.5 ${notes} ${notes}`;
  };
  return {
    right: bars.map(([, , figure]) => `${halfBar(figure!)} ${halfBar(figure!)}`).join(' | '),
    left: bars.map(([low, high]) => `${low}:0.25 ${high}:1.75 ${low}:0.25 ${high}:1.75`).join(' | '),
  };
}

const odeVerse = 'E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1';
const minuetOpening = 'D5:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5:1 G4:1 G4:1 | E5:1 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5:1 G4:1 G4:1';
const eliseTurn = 'E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 | A4:0.5 r:0.25 C4:0.25 E4:0.25 A4:0.25';
const eliseBass = 'A2:0.25 E3:0.25 A3:0.25 r:0.75';
const prelude = preludeInC();

const songs: SongDefinition[] = [
  {
    id: 'twinkle-twinkle',
    title: 'Twinkle, Twinkle, Little Star',
    composer: 'melodia tradycyjna',
    difficulty: 1,
    tags: ['dla dzieci', 'pierwsze kroki'],
    bpm: 100,
    timeSignature: [4, 4],
    right: [
      'C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2',
      'G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2',
      'C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2',
    ].join(' | '),
    left: [
      'C3:4 | F3:2 C3:2 | F3:2 C3:2 | G2:2 C3:2',
      'C3:2 G2:2 | C3:2 G2:2 | C3:2 G2:2 | C3:2 G2:2',
      'C3:4 | F3:2 C3:2 | F3:2 C3:2 | G2:2 C3:2',
    ].join(' | '),
  },
  {
    id: 'panie-janie',
    title: 'Panie Janie',
    composer: 'melodia tradycyjna',
    difficulty: 1,
    tags: ['dla dzieci', 'pierwsze kroki'],
    bpm: 100,
    timeSignature: [4, 4],
    right:
      'C4:1 D4:1 E4:1 C4:1 | C4:1 D4:1 E4:1 C4:1 | E4:1 F4:1 G4:2 | E4:1 F4:1 G4:2 | ' +
      'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 | C4:1 G3:1 C4:2 | C4:1 G3:1 C4:2',
    left: Array.from({ length: 8 }, () => 'C3:2 G2:2').join(' | '),
  },
  {
    id: 'oda-do-radosci',
    title: 'Oda do radości',
    composer: 'Ludwig van Beethoven',
    difficulty: 1,
    tags: ['klasyka', 'pierwsze kroki'],
    bpm: 100,
    timeSignature: [4, 4],
    right:
      `${odeVerse} | E4:1.5 D4:0.5 D4:2 | ${odeVerse} | D4:1.5 C4:0.5 C4:2 | ` +
      'D4:1 D4:1 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 G3:2 | ' +
      `${odeVerse} | D4:1.5 C4:0.5 C4:2`,
    left:
      'C3:4 | G2:4 | C3:4 | G2:4 | C3:4 | G2:4 | C3:4 | G2:2 C3:2 | ' +
      'G2:4 | C3:4 | G2:4 | C3:2 G2:2 | C3:4 | G2:4 | C3:4 | G2:2 C3:2',
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells (refren)',
    composer: 'James Lord Pierpont',
    difficulty: 2,
    tags: ['święta'],
    bpm: 120,
    timeSignature: [4, 4],
    right:
      'E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | ' +
      'F4:1 F4:1 F4:1.5 F4:0.5 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 | ' +
      'E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | ' +
      'F4:1 F4:1 F4:1 F4:1 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | G4:1 G4:1 F4:1 D4:1 | C4:4',
    left:
      'C3:4 | C3:4 | C3:4 | C3:4 | F3:4 | C3:4 | D3:4 | G2:4 | ' +
      'C3:4 | C3:4 | C3:4 | C3:4 | F3:4 | C3:4 | G2:4 | C3:4',
  },
  {
    id: 'menuet-g-dur',
    title: 'Menuet G-dur (lewa ręka uproszczona)',
    composer: 'Christian Petzold',
    difficulty: 3,
    tags: ['klasyka', 'barok'],
    bpm: 100,
    timeSignature: [3, 4],
    right:
      `${minuetOpening} | C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | ` +
      `F#4:1 G4:0.5 A4:0.5 B4:0.5 G4:0.5 | A4:3 | ${minuetOpening} | C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | ` +
      'B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | A4:1 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 | G4:3',
    left:
      'G3:3 | B3:3 | C4:3 | B3:3 | A3:3 | G3:3 | D3:3 | D3:3 | ' +
      'G3:3 | B3:3 | C4:3 | B3:3 | A3:3 | G3:3 | D3:3 | G2:3',
  },
  {
    id: 'dla-elizy',
    title: 'Dla Elizy (początek)',
    composer: 'Ludwig van Beethoven',
    difficulty: 3,
    tags: ['klasyka'],
    bpm: 66,
    timeSignature: [3, 8],
    // The piece starts with a two-note upbeat; the rest fills the first measure so bar lines fall right.
    right:
      `r:1 E5:0.25 D#5:0.25 | ${eliseTurn} | B4:0.5 r:0.25 E4:0.25 G#4:0.25 B4:0.25 | ` +
      `C5:0.5 r:0.25 E4:0.25 E5:0.25 D#5:0.25 | ${eliseTurn} | B4:0.5 r:0.25 E4:0.25 C5:0.25 B4:0.25 | A4:1.5`,
    left:
      `r:1.5 | r:1.5 | ${eliseBass} | E2:0.25 E3:0.25 G#3:0.25 r:0.75 | ${eliseBass} | r:1.5 | ${eliseBass} | ` +
      `E2:0.25 E3:0.25 G#3:0.25 r:0.75 | ${eliseBass}`,
  },
  {
    id: 'preludium-c-dur',
    title: 'Preludium C-dur BWV 846 (takty 1-8)',
    composer: 'Johann Sebastian Bach',
    difficulty: 3,
    tags: ['klasyka', 'barok'],
    bpm: 66,
    timeSignature: [4, 4],
    ...prelude,
  },
];

const mutopiaPieces: MutopiaPiece[] = [
  {
    id: 'menuet-g-dur-bwv-anh-114',
    title: 'Menuet G-dur BWV Anh. 114',
    composer: 'Christian Petzold',
    tags: ['klasyka', 'barok'],
    path: 'BachJS/BWVAnh114/anna-magdalena-04',
  },
  {
    id: 'menuet-g-moll-bwv-anh-115',
    title: 'Menuet g-moll BWV Anh. 115',
    composer: 'Christian Petzold',
    tags: ['klasyka', 'barok'],
    path: 'BachJS/BWVAnh115/anna-magdalena-05',
  },
  {
    id: 'menuet-g-dur-bwv-anh-116',
    title: 'Menuet G-dur BWV Anh. 116',
    composer: 'autor nieznany',
    tags: ['klasyka', 'barok'],
    path: 'BachJS/BWVAnh116/anna-magdalena-07',
  },
  {
    id: 'burgmuller-szczerosc',
    title: 'Szczerość op. 100 nr 1',
    composer: 'Friedrich Burgmüller',
    tags: ['klasyka', 'etiudy'],
    path: 'BurgmullerJFF/O100/25EF-01',
  },
  {
    id: 'burgmuller-arabeska',
    title: 'Arabeska op. 100 nr 2',
    composer: 'Friedrich Burgmüller',
    tags: ['klasyka', 'etiudy'],
    path: 'BurgmullerJFF/O100/25EF-02',
  },
  {
    id: 'burgmuller-pastoralka',
    title: 'Pastorałka op. 100 nr 3',
    composer: 'Friedrich Burgmüller',
    tags: ['klasyka', 'etiudy'],
    path: 'BurgmullerJFF/O100/25EF-03',
  },
  {
    id: 'czajkowski-poranna-modlitwa',
    title: 'Poranna modlitwa op. 39 nr 1',
    composer: 'Piotr Czajkowski',
    tags: ['klasyka', 'romantyzm'],
    path: 'TchaikovskyPI/O39/01MorningPrayer',
  },
  {
    id: 'czajkowski-stara-piosenka-francuska',
    title: 'Stara piosenka francuska op. 39 nr 16',
    composer: 'Piotr Czajkowski',
    tags: ['klasyka', 'romantyzm'],
    path: 'TchaikovskyPI/O39/16OldFrenchSong',
  },
  {
    id: 'czerny-cwiczenie-op-821-nr-1',
    title: 'Ćwiczenie op. 821 nr 1',
    composer: 'Carl Czerny',
    tags: ['etiudy'],
    path: 'CzernyC/Op_821/Czerny_Op_821_No_001',
  },
];

async function download(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

function catalogEntry(
  song: { id: string; title: string; composer: string; tags: string[] },
  difficulty: number | null,
  midi: Uint8Array,
) {
  const file = `${song.id}.mid`;
  writeFileSync(new URL(`../public/songs/${file}`, import.meta.url), midi);
  return {
    id: song.id,
    title: song.title,
    composer: song.composer,
    difficulty,
    durationSec: Math.round(new Midi(midi).duration * 10) / 10,
    tags: song.tags,
    license: 'public-domain',
    file,
  };
}

const written = songs.map((song) => {
  const midi = new Midi();
  midi.header.name = song.title;
  midi.header.setTempo(song.bpm);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: song.timeSignature });
  midi.header.update();
  const rightTicks = addPart(midi, 'Prawa ręka', song.right);
  const leftTicks = addPart(midi, 'Lewa ręka', song.left);
  if (rightTicks !== leftTicks) throw new Error(`${song.id}: hands differ in length (${rightTicks} vs ${leftTicks} ticks)`);
  return catalogEntry(song, song.difficulty, midi.toArray());
});

// Mutopia gives no difficulty level, so these songs have none.
const downloaded = await Promise.all(
  mutopiaPieces.map(async (piece) => {
    const base = `${MUTOPIA_FTP}/${piece.path}/${piece.path.split('/').at(-1)}`;
    const rdf = await (await download(`${base}.rdf`)).text();
    const licence = /<mp:licence>([^<]*)</.exec(rdf)?.[1];
    if (licence !== MUTOPIA_PUBLIC_DOMAIN) throw new Error(`${piece.id}: licence is "${licence}", not public domain`);
    return catalogEntry(piece, null, new Uint8Array(await (await download(`${base}.mid`)).arrayBuffer()));
  }),
);

const catalog = [...written, ...downloaded];

writeFileSync(new URL('../public/songs/catalog.json', import.meta.url), `${JSON.stringify({ songs: catalog }, null, 2)}\n`);
console.log(`Wrote ${catalog.length} songs to public/songs`);
