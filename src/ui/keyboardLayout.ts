import { HIGHEST_PITCH, LOWEST_PITCH } from '../song/song';

export interface KeyRect {
  pitch: number;
  x: number;
  width: number;
  black: boolean;
}

export interface KeyRange {
  low: number;
  high: number;
}

const BLACK_KEY_WIDTH = 0.6;
const MIN_KEYS = 24;

export function isBlack(pitch: number): boolean {
  return [1, 3, 6, 8, 10].includes(pitch % 12);
}

/** Keys to show: whole octaves around the song's notes (at least two), or all 88 keys. */
export function keyRange(pitches: readonly number[], fullKeyboard: boolean): KeyRange {
  if (fullKeyboard || pitches.length === 0) return { low: LOWEST_PITCH, high: HIGHEST_PITCH };
  const lowest = Math.min(...pitches);
  const highest = Math.max(...pitches);
  let low = Math.max(LOWEST_PITCH, lowest - (lowest % 12));
  let high = Math.min(HIGHEST_PITCH, highest + (11 - (highest % 12)));
  if (high - low + 1 < MIN_KEYS) low = Math.max(LOWEST_PITCH, low - 12);
  if (high - low + 1 < MIN_KEYS) high = Math.min(HIGHEST_PITCH, high + 12);
  return { low, high };
}

/** White keys share the width equally; black keys sit centred on the gap between two white keys. */
export function layoutKeys(range: KeyRange, width: number): KeyRect[] {
  let whiteCount = 0;
  for (let pitch = range.low; pitch <= range.high; pitch++) if (!isBlack(pitch)) whiteCount++;
  const whiteWidth = width / whiteCount;
  const blackWidth = whiteWidth * BLACK_KEY_WIDTH;
  const keys: KeyRect[] = [];
  let whiteIndex = 0;
  for (let pitch = range.low; pitch <= range.high; pitch++) {
    if (isBlack(pitch)) {
      keys.push({ pitch, x: whiteIndex * whiteWidth - blackWidth / 2, width: blackWidth, black: true });
    } else {
      keys.push({ pitch, x: whiteIndex * whiteWidth, width: whiteWidth, black: false });
      whiteIndex++;
    }
  }
  return keys;
}

/** Key under a point; `upperPart` is true where black keys are, so they win over the white key beneath. */
export function keyAt(keys: readonly KeyRect[], x: number, upperPart: boolean): number | null {
  const inside = (key: KeyRect) => x >= key.x && x < key.x + key.width;
  const black = upperPart ? keys.find((key) => key.black && inside(key)) : undefined;
  return (black ?? keys.find((key) => !key.black && inside(key)))?.pitch ?? null;
}
