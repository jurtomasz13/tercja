import { describe, expect, it } from 'vitest';
import { makeSong } from '../song/testing';
import { PracticeEngine, SPEED_UP_PASSES } from './engine';
import { TIMING_CREDIT } from './score';

// Opening of "Ode to Joy" in the right hand with a left-hand chord under the first note.
const ode = makeSong([
  [48, 0, 2, 'left'],
  [52, 0, 2, 'left'],
  [64, 0, 0.5, 'right'],
  [64, 0.5, 0.5, 'right'],
  [65, 1, 0.5, 'right'],
  [67, 1.5, 0.5, 'right'],
  [67, 2, 0.5, 'right'],
  [65, 2.5, 0.5, 'right'],
]);

function engine(mode: 'wait' | 'flow' | 'listen', hands: 'both' | 'left' | 'right' = 'both', speed = 1, inputLatencySec = 0) {
  return new PracticeEngine(ode, { mode, hands, speed, speedUp: false, inputLatencySec });
}

describe('wait mode', () => {
  it('stops at a chord until every note of it is pressed, in any order', () => {
    const practice = engine('wait');
    practice.advance(0.1);
    expect(practice.waiting).toBe(true);
    expect(practice.position).toBe(0);
    expect(practice.expectedNotes().map((note) => note.pitch)).toEqual([48, 52, 64]);

    expect(practice.press(64, 0).kind).toBe('hit');
    expect(practice.press(64, 0).kind).toBe('ignored');
    expect(practice.press(48, 0).kind).toBe('hit');
    practice.advance(0.1);
    expect(practice.position).toBe(0);

    expect(practice.press(52, 0).kind).toBe('hit');
    practice.advance(0.1);
    expect(practice.waiting).toBe(false);
    expect(practice.position).toBeCloseTo(0.1);
  });

  it('counts a wrong key without moving on', () => {
    const practice = engine('wait', 'right');
    practice.advance(0.1);
    expect(practice.press(60, 0).kind).toBe('wrong');
    expect(practice.press(64, 0).kind).toBe('hit');
    practice.advance(0.3);
    expect(practice.position).toBe(0.3);
    practice.advance(0.3);
    expect(practice.position).toBe(0.5);
    expect(practice.counts).toEqual({ hits: 1, misses: 0, wrong: 1, timingCredit: null });
  });

  it('accepts a key pressed shortly before the song reaches its note', () => {
    const practice = engine('wait', 'right');
    practice.advance(0.1);
    practice.press(64, 0);
    practice.advance(0.3);
    expect(practice.press(64, 0.3).kind).toBe('hit');
    practice.advance(0.3);
    expect(practice.position).toBeCloseTo(0.6);
  });

  it('counts a chord the song stood on for longer than a beat as a hesitation', () => {
    const practice = engine('wait', 'right');
    practice.advance(0.1);
    practice.advance(0.6);
    practice.press(64, 0);
    practice.advance(0.5);
    expect(practice.waiting).toBe(true);
    practice.press(64, 0.5);
    expect(practice.summary()).toMatchObject({ hesitations: 1, troubleMeasures: [0] });
  });

  it('does not wait for the hand that is not practised', () => {
    const practice = engine('wait', 'left');
    practice.advance(0.1);
    practice.press(48, 0);
    practice.press(52, 0);
    practice.advance(5);
    expect(practice.finished).toBe(true);
  });
});

describe('flow mode', () => {
  it('scores hits inside the timing window, wrong keys and missed notes', () => {
    const practice = engine('flow', 'right');
    practice.advance(0.05);
    expect(practice.press(64, 0.05).kind).toBe('hit');
    practice.advance(0.5);
    expect(practice.press(62, 0.55).kind).toBe('wrong');
    practice.advance(3);
    expect(practice.finished).toBe(true);
    expect(practice.counts).toEqual({ hits: 1, misses: 5, wrong: 1, timingCredit: TIMING_CREDIT.good });
  });

  it('grades each hit by how far from its note it was, as a part of the beat', () => {
    // 120 BPM: a beat is 0.5 s, so exact up to 31 ms, good up to 62 ms, on the edge up to 125 ms.
    const practice = engine('flow', 'right');
    expect(practice.press(64, 0.02)).toMatchObject({ timing: { grade: 'exact' } });
    expect(practice.press(64, 0.55)).toMatchObject({ timing: { grade: 'good', early: false } });
    expect(practice.press(65, 0.9)).toMatchObject({ timing: { grade: 'edge', early: true } });
    expect(practice.counts.timingCredit).toBeCloseTo(TIMING_CREDIT.exact + TIMING_CREDIT.good + TIMING_CREDIT.edge);
    expect(practice.summary()).toMatchObject({ early: 1, late: 1, troubleMeasures: [0] });
  });

  it('gives the same grade to the same part of the beat at a slower tempo', () => {
    const half = engine('flow', 'right', 0.5);
    expect(half.press(64, 0.05)).toMatchObject({ timing: { grade: 'good' } });
    const full = engine('flow', 'right', 1);
    expect(full.press(64, 0.05)).toMatchObject({ timing: { grade: 'good' } });
  });

  it('never widens the window beyond a quarter of a second, however slow the tempo', () => {
    // At 25% a beat lasts 2 s and a quarter of it would be 0.5 s.
    const practice = engine('flow', 'right', 0.25);
    expect(practice.press(64, 0.1).kind).toBe('wrong');
    expect(practice.press(64, 0.06).kind).toBe('hit');
  });

  it('matches each note once, choosing the nearest one, and reports early and late hits', () => {
    const practice = engine('flow', 'right');
    const first = practice.press(64, 0.4);
    expect(first.kind === 'hit' && first.note.start).toBe(0.5);
    const second = practice.press(64, 0.1);
    expect(second.kind === 'hit' && second.note.start).toBe(0);
    expect(practice.press(64, 0.45).kind).toBe('wrong');
    expect(practice.summary()).toMatchObject({ early: 1, late: 1 });
  });

  it('waits for keys delayed by the input latency before marking a note as missed', () => {
    // With 200 ms latency a key played exactly at 1 s reaches the app at 1.2 s; its corrected time is 1 s.
    const practice = engine('flow', 'right', 1, 0.2);
    practice.advance(1.2);
    expect(practice.press(65, 1).kind).toBe('hit');
  });

  it('widens the timing window in song time when the tempo is slower', () => {
    const slow = engine('flow', 'right', 0.5);
    expect(slow.press(64, 0.07).kind).toBe('hit');
    const normal = engine('flow', 'right', 1);
    expect(normal.press(64, 0.17).kind).toBe('wrong');
  });
});

describe('loops and seeking', () => {
  it('returns to the loop start, judges the notes again and keeps totals', () => {
    const practice = engine('flow', 'right');
    practice.setLoop({ start: 1, end: 2 });
    expect(practice.position).toBe(1);
    practice.press(65, 1);
    practice.press(67, 1.5);
    const range = practice.advance(1.2);
    expect(range).toEqual({ from: 1, to: 2 });
    expect(practice.position).toBe(1);
    expect(practice.lastPassScore).toBe(1);
    practice.advance(1.1);
    expect(practice.counts).toEqual({ hits: 2, misses: 2, wrong: 0, timingCredit: 2 });
    expect(practice.lastPassScore).toBe(0);
  });

  it(`speeds up only after ${SPEED_UP_PASSES} passes in a row with at least 90%`, () => {
    const practice = new PracticeEngine(ode, { mode: 'flow', hands: 'right', speed: 0.5, speedUp: true, inputLatencySec: 0 });
    practice.setLoop({ start: 1, end: 2 });
    const pass = (clean: boolean) => {
      if (clean) {
        practice.press(65, 1);
        practice.press(67, 1.5);
      }
      practice.advance(2.1);
    };
    pass(true);
    pass(true);
    pass(false);
    pass(true);
    pass(true);
    expect(practice.speed).toBe(0.5);
    pass(true);
    expect(practice.speed).toBe(0.55);
  });

  it('starts counting good passes again when the player changes the tempo', () => {
    const practice = new PracticeEngine(ode, { mode: 'flow', hands: 'right', speed: 0.5, speedUp: true, inputLatencySec: 0 });
    practice.setLoop({ start: 1, end: 2 });
    const cleanPass = () => {
      practice.press(65, 1);
      practice.press(67, 1.5);
      practice.advance(2.1);
    };
    cleanPass();
    cleanPass();
    practice.setSpeed(0.7);
    cleanPass();
    expect(practice.speed).toBe(0.7);
  });

  it('makes notes after the new position playable again', () => {
    const practice = engine('flow', 'right');
    practice.press(64, 0);
    practice.advance(3);
    practice.seek(0);
    expect(practice.stateOf(ode.notes[2]!)).toBe('pending');
    expect(practice.press(64, 0).kind).toBe('hit');
    expect(practice.counts.hits).toBe(2);
  });
});

describe('summary', () => {
  it('lists the measures with a wrong key or a missed note', () => {
    const practice = engine('flow', 'right');
    practice.press(64, 0);
    practice.press(64, 0.5);
    practice.press(65, 1);
    practice.press(67, 1.5);
    practice.press(70, 2.2);
    practice.advance(3);
    expect(practice.summary().troubleMeasures).toEqual([1]);
    expect(practice.counts).toEqual({ hits: 4, misses: 2, wrong: 1, timingCredit: 4 });
  });

  it('does not judge anything in listen mode', () => {
    const practice = engine('listen');
    expect(practice.press(64, 0).kind).toBe('ignored');
    practice.advance(10);
    expect(practice.finished).toBe(true);
    expect(practice.counts).toEqual({ hits: 0, misses: 0, wrong: 0, timingCredit: null });
  });
});
