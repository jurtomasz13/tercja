export type NoteNaming = 'polish' | 'english' | 'solfege';

// Polish naming uses H for B natural and B for B flat; sharps take the -is ending.
const NAMES: Record<NoteNaming, readonly string[]> = {
  polish: ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'],
  english: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  solfege: ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'],
};

export const NAMING_LABELS: Record<NoteNaming, string> = {
  polish: 'C D E F G A H',
  english: 'C D E F G A B',
  solfege: 'Do Re Mi',
};

/** Name of a MIDI pitch; with `withOctave` in scientific notation where middle C (60) is C4. */
export function noteName(pitch: number, naming: NoteNaming, withOctave = false): string {
  const name = NAMES[naming][pitch % 12]!;
  return withOctave ? `${name}${Math.floor(pitch / 12) - 1}` : name;
}
