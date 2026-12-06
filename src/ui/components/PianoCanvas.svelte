<script lang="ts">
  import { onMount } from 'svelte';
  import { emitKey, heldKeys, onKey, pedal } from '../../midi/keyInput';
  import { noteName, type NoteNaming } from '../../midi/noteNames';
  import type { PracticeEngine } from '../../practice/engine';
  import { lowerBound, type Hand, type SongNote } from '../../song/song';
  import { keyAt, layoutKeys, type KeyRange, type KeyRect } from '../keyboardLayout';

  interface Props {
    /** Null in free play: the keyboard is drawn with the keys just played rising above it. */
    engine: PracticeEngine | null;
    range: KeyRange;
    naming: NoteNaming;
    showNames: boolean;
    lookAheadSec: number;
  }

  let { engine, range, naming, showNames, lookAheadSec }: Props = $props();

  const BLACK_KEY_DEPTH = 0.62;
  const TRAIL_SEC = 4;
  const SCREEN_VELOCITY = 0.75;

  let canvas: HTMLCanvasElement;
  let keys: KeyRect[] = [];
  let keyByPitch = new Map<number, KeyRect>();
  let stageHeight = 0;
  let keyboardHeight = 0;
  const pointers = new Map<number, number>();
  const trail: Array<{ pitch: number; start: number; end: number | null }> = [];
  let colors: Record<string, string> = {};
  let font = '';

  function readColors(): Record<string, string> {
    const style = getComputedStyle(document.documentElement);
    const names = ['accent', 'ok', 'miss', 'pressed', 'stage', 'stage-line', 'stage-text', 'other-notes', 'key-white', 'key-black', 'key-edge', 'note-label'];
    const read = Object.fromEntries(names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
    return { ...read, right: style.getPropertyValue('--right-hand').trim(), left: style.getPropertyValue('--left-hand').trim() };
  }

  function noteColor(note: SongNote): string {
    if (!engine?.isPracticedNote(note)) return colors['other-notes']!;
    const state = engine.stateOf(note);
    if (state === 'hit') return colors.ok!;
    if (state === 'missed') return colors.miss!;
    return colors[note.hand]!;
  }

  function drawNotes(ctx: CanvasRenderingContext2D, practice: PracticeEngine, width: number): void {
    const position = practice.position;
    const pxPerSec = stageHeight / lookAheadSec;
    const yOf = (time: number) => stageHeight - (time - position) * pxPerSec;
    ctx.font = `600 12px ${font}`;
    ctx.textAlign = 'left';
    const { measureStarts, notes } = practice.song;
    for (let m = lowerBound(measureStarts, position, (t) => t); m < measureStarts.length; m++) {
      const y = yOf(measureStarts[m]!);
      if (y < 0) break;
      ctx.fillStyle = colors['stage-line']!;
      ctx.fillRect(0, y, width, 1);
      ctx.fillStyle = colors['stage-text']!;
      ctx.fillText(String(m + 1), 6, y - 4);
    }
    const longest = practice.song.notes.reduce((max, note) => Math.max(max, note.duration), 0);
    ctx.textAlign = 'center';
    for (let i = lowerBound(notes, position - longest, (n) => n.start); i < notes.length; i++) {
      const note = notes[i]!;
      if (note.start > position + lookAheadSec) break;
      const key = keyByPitch.get(note.pitch);
      if (!key || note.start + note.duration < position) continue;
      const bottom = Math.min(stageHeight, yOf(note.start));
      const top = yOf(note.start + note.duration);
      ctx.fillStyle = noteColor(note);
      // A 2 px gap keeps repeated notes of the same key apart.
      ctx.fillRect(key.x + 1, top + 1, key.width - 2, bottom - top - 2);
      if (showNames && bottom - top > 18 && key.width >= 14) {
        ctx.fillStyle = colors['note-label']!;
        ctx.fillText(noteName(note.pitch, naming), key.x + key.width / 2, bottom - 6);
      }
    }
  }

  function drawTrail(ctx: CanvasRenderingContext2D, now: number): void {
    const pxPerMs = stageHeight / (TRAIL_SEC * 1000);
    for (let i = trail.length - 1; i >= 0; i--) {
      const item = trail[i]!;
      const bottom = item.end === null ? stageHeight : stageHeight - (now - item.end) * pxPerMs;
      if (bottom < 0) {
        trail.splice(i, 1);
        continue;
      }
      const key = keyByPitch.get(item.pitch);
      if (!key) continue;
      const top = stageHeight - (now - item.start) * pxPerMs;
      ctx.fillStyle = colors.pressed!;
      ctx.fillRect(key.x + 1, top, key.width - 2, bottom - top);
    }
  }

  function keyFill(key: KeyRect, expected: Map<number, Hand>): string {
    const wanted = expected.get(key.pitch);
    if (heldKeys.has(key.pitch)) return wanted || !engine ? colors.ok! : colors.pressed!;
    if (wanted) return colors[wanted]!;
    return key.black ? colors['key-black']! : colors['key-white']!;
  }

  function drawKeyboard(ctx: CanvasRenderingContext2D, width: number): void {
    const expected = new Map((engine?.expectedNotes() ?? []).map((note) => [note.pitch, note.hand] as const));
    const top = stageHeight;
    ctx.textAlign = 'center';
    for (const key of keys) {
      if (key.black) continue;
      ctx.fillStyle = keyFill(key, expected);
      ctx.fillRect(key.x, top, key.width, keyboardHeight);
      ctx.fillStyle = colors['key-edge']!;
      ctx.fillRect(key.x + key.width - 1, top, 1, keyboardHeight);
      const isC = key.pitch % 12 === 0;
      if ((showNames || isC) && key.width >= 11) {
        ctx.fillStyle = colors['key-black']!;
        ctx.font = `${isC ? 700 : 500} ${Math.min(14, key.width * 0.55)}px ${font}`;
        ctx.fillText(noteName(key.pitch, naming, isC), key.x + key.width / 2, top + keyboardHeight - 8);
      }
    }
    for (const key of keys) {
      if (!key.black) continue;
      ctx.fillStyle = keyFill(key, expected);
      ctx.fillRect(key.x, top, key.width, keyboardHeight * BLACK_KEY_DEPTH);
    }
    ctx.fillStyle = colors.accent!;
    ctx.fillRect(0, top - 3, width, 3);
    if (pedal.down) {
      ctx.fillStyle = colors.pressed!;
      ctx.textAlign = 'right';
      ctx.font = `700 13px ${font}`;
      ctx.fillText('PEDAŁ', width - 8, top - 10);
    }
  }

  function draw(now: number): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    keyboardHeight = Math.min(Math.max(height * 0.26, 64), 190);
    stageHeight = height - keyboardHeight;
    keys = layoutKeys(range, width);
    keyByPitch = new Map(keys.map((key) => [key.pitch, key]));
    ctx.fillStyle = colors.stage!;
    ctx.fillRect(0, 0, width, stageHeight);
    for (const key of keys) {
      if (key.pitch % 12 === 0) {
        ctx.fillStyle = colors['stage-line']!;
        ctx.fillRect(key.x, 0, 1, stageHeight);
      }
    }
    if (engine) drawNotes(ctx, engine, width);
    else drawTrail(ctx, now);
    drawKeyboard(ctx, width);
  }

  function pitchAt(event: PointerEvent): number | null {
    const bounds = canvas.getBoundingClientRect();
    const y = event.clientY - bounds.top;
    if (y < stageHeight) return null;
    return keyAt(keys, event.clientX - bounds.left, y < stageHeight + keyboardHeight * BLACK_KEY_DEPTH);
  }

  function press(pointerId: number, pitch: number | null, time: number): void {
    const previous = pointers.get(pointerId);
    if (previous === pitch) return;
    if (previous !== undefined) emitKey({ type: 'off', pitch: previous, time, source: 'screen' });
    if (pitch === null) {
      pointers.delete(pointerId);
      return;
    }
    pointers.set(pointerId, pitch);
    emitKey({ type: 'on', pitch, velocity: SCREEN_VELOCITY, time, source: 'screen' });
  }

  onMount(() => {
    colors = readColors();
    font = getComputedStyle(document.documentElement).getPropertyValue('--font').trim();
    let frame = 0;
    const loop = (now: number) => {
      draw(now);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const stopListening = onKey((event) => {
      if (engine) return;
      if (event.type === 'on') trail.push({ pitch: event.pitch, start: event.time, end: null });
      if (event.type === 'off') {
        const open = trail.findLast((item) => item.pitch === event.pitch && item.end === null);
        if (open) open.end = event.time;
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      stopListening();
      for (const pointerId of [...pointers.keys()]) press(pointerId, null, performance.now());
    };
  });
</script>

<canvas
  bind:this={canvas}
  aria-label="Klawiatura i spadające nuty. Klawisze na dole można naciskać palcem albo myszą."
  onpointerdown={(event) => {
    const pitch = pitchAt(event);
    if (pitch === null) return;
    canvas.setPointerCapture(event.pointerId);
    press(event.pointerId, pitch, event.timeStamp);
  }}
  onpointermove={(event) => {
    if (pointers.has(event.pointerId)) press(event.pointerId, pitchAt(event), event.timeStamp);
  }}
  onpointerup={(event) => press(event.pointerId, null, event.timeStamp)}
  onpointercancel={(event) => press(event.pointerId, null, event.timeStamp)}
></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    user-select: none;
  }
</style>
