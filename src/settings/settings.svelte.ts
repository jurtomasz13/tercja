import { db } from '../library/db';
import type { NoteNaming } from '../midi/noteNames';
import type { HandsChoice, PracticeMode } from '../practice/engine';
import type { Grid, PassHands } from '../song/recording';
import type { Theme } from '../ui/theme';

export interface PracticePreferences {
  mode: PracticeMode;
  hands: HandsChoice;
  metronome: boolean;
  countIn: boolean;
  accompaniment: boolean;
  guideSound: boolean;
  speedUp: boolean;
}

/** How the next recording starts; the last choices are kept. */
export interface RecordingPreferences {
  bpm: number;
  timeSignature: [number, number];
  metronome: boolean;
  hands: PassHands;
  grid: Grid;
}

export interface Settings {
  theme: Theme;
  noteNaming: NoteNaming;
  showNoteNames: boolean;
  fullKeyboard: boolean;
  /** Seconds of music visible above the keyboard. */
  lookAheadSec: number;
  latencyMs: number;
  /** Days with practice per week; a weekly goal leaves room for days off. */
  weeklyGoalDays: number;
  /** Play the app's piano sound for keys pressed on the instrument (it usually has its own speakers). */
  keySound: boolean;
  /** 0..1 */
  volume: number;
  /** The bar at the top of the screen is folded into a small tab, to leave room on phones. */
  topBarHidden: boolean;
  practice: PracticePreferences;
  recording: RecordingPreferences;
  seededBuiltins: string[];
}

const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'studio',
  noteNaming: 'polish',
  showNoteNames: true,
  fullKeyboard: false,
  lookAheadSec: 3,
  latencyMs: 0,
  weeklyGoalDays: 4,
  keySound: false,
  volume: 0.8,
  topBarHidden: false,
  practice: {
    mode: 'wait',
    hands: 'both',
    metronome: false,
    countIn: true,
    accompaniment: true,
    guideSound: false,
    speedUp: false,
  },
  recording: {
    bpm: 80,
    timeSignature: [4, 4],
    metronome: true,
    hands: 'both',
    grid: 2,
  },
  seededBuiltins: [],
};

export const settings: Settings = $state(structuredClone(DEFAULT_SETTINGS));

/** Stored settings from an older app version may lack newer fields; those take their default value. */
export async function loadSettings(): Promise<void> {
  const stored = await (await db()).get('settings', SETTINGS_KEY);
  const merged = stored
    ? {
        ...DEFAULT_SETTINGS,
        ...stored,
        practice: { ...DEFAULT_SETTINGS.practice, ...stored.practice },
        recording: { ...DEFAULT_SETTINGS.recording, ...stored.recording },
      }
    : structuredClone(DEFAULT_SETTINGS);
  Object.assign(settings, merged);
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  Object.assign(settings, patch);
  await (await db()).put('settings', $state.snapshot(settings), SETTINGS_KEY);
}

export async function updatePracticePreferences(patch: Partial<PracticePreferences>): Promise<void> {
  await updateSettings({ practice: { ...settings.practice, ...patch } });
}
