<script lang="ts">
  import { onMount } from 'svelte';
  import { getSong, loadSong } from '../../library/songs';
  import { noteName } from '../../midi/noteNames';
  import { Player, type Feedback } from '../../practice/player.svelte';
  import { score } from '../../practice/score';
  import { listSongSessions } from '../../progress/sessions';
  import { measureTrouble } from '../../progress/stats';
  import { settings } from '../../settings/settings.svelte';
  import { measureRange } from '../../song/song';
  import { AppError } from '../../shared/appError';
  import { attempt, reportError } from '../errors.svelte';
  import { formatMeasures, formatPercent } from '../format';
  import { keyRange } from '../keyboardLayout';
  import PianoCanvas from '../components/PianoCanvas.svelte';
  import PracticeSettings from '../components/PracticeSettings.svelte';
  import ResultsPanel from '../components/ResultsPanel.svelte';
  import Stepper from '../components/Stepper.svelte';
  import Timeline from '../components/Timeline.svelte';
  import TopBarToggle from '../components/TopBarToggle.svelte';

  let { songId, onexit }: { songId: string; onexit: () => void } = $props();

  const OFF_TEXT = {
    good: { early: 'Trochę za wcześnie', late: 'Trochę za późno' },
    edge: { early: 'Za wcześnie', late: 'Za późno' },
  };

  function feedbackText({ kind, timing }: Feedback): string {
    if (kind === 'wrong') return 'Zły klawisz';
    if (!timing) return 'Dobrze';
    if (timing.grade === 'exact') return 'Dokładnie';
    return OFF_TEXT[timing.grade][timing.early ? 'early' : 'late'];
  }

  const feedbackClass = ({ kind, timing }: Feedback) => (kind === 'wrong' ? 'wrong' : timing && timing.grade !== 'exact' ? 'off' : 'hit');
  const MIN_SPEED = 0.25;
  const MAX_SPEED = 1.5;

  let player = $state<Player | null>(null);
  let composer = $state<string | null>(null);
  let showSettings = $state(false);

  const song = $derived(player?.song);
  const range = $derived(keyRange(song?.notes.map((note) => note.pitch) ?? [], settings.fullKeyboard));
  const liveScore = $derived(player ? score(player.counts) : null);
  const trouble = $derived(player && song ? measureTrouble(player.history, song.measureStarts.length) : null);
  const waitingFor = $derived((player?.waitingFor ?? []).map((pitch) => noteName(pitch, settings.noteNaming, true)).join(' + '));

  onMount(() => {
    void attempt(async () => {
      const [record, history] = await Promise.all([getSong(songId), listSongSessions(songId)]);
      composer = record.composer;
      player = new Player(songId, loadSong(record), { ...settings.practice, speed: 1, transpose: 0, handsSwapped: false }, history);
    });
    return () => player?.dispose();
  });

  // Phones dim the screen when nobody touches it, which happens all the time when playing on a piano.
  $effect(() => {
    if (!player?.playing || !('wakeLock' in navigator)) return;
    const lock = navigator.wakeLock.request('screen');
    lock.catch((error: unknown) =>
      reportError(new AppError('Telefon może wygasić ekran podczas grania (nie udało się go zablokować).', { cause: error })),
    );
    return () => void lock.then((sentinel) => sentinel.release(), () => undefined);
  });

  function changeSpeed(delta: number): void {
    if (!player) return;
    player.setSpeed(Math.min(MAX_SPEED, Math.max(MIN_SPEED, Math.round((player.setup.speed + delta) * 100) / 100)));
  }

  function loopMeasure(measure: number, count = 1): void {
    if (!player) return;
    player.setLoop(measureRange(player.song, measure, count));
  }

  function extendLoop(): void {
    const loop = player?.loop;
    if (!player || !loop) return;
    const first = player.song.measureStarts.indexOf(loop.start);
    const count = player.song.measureStarts.filter((start) => start >= loop.start && start < loop.end).length;
    loopMeasure(first, count + 1);
  }

  function stepMeasure(delta: number): void {
    if (!player) return;
    const target = Math.min(Math.max(0, player.measure + delta), player.song.measureStarts.length - 1);
    player.seek(player.song.measureStarts[target]!);
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!player || (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [role="slider"], .sheet'))) return;
    if (event.code === 'Space') {
      event.preventDefault();
      if (player.playing || player.countingIn) player.pause();
      else player.play();
    } else if (event.code === 'ArrowLeft') stepMeasure(-1);
    else if (event.code === 'ArrowRight') stepMeasure(1);
  }

  const loopLabel = $derived.by(() => {
    if (!player?.loop || !song) return null;
    const { start, end } = player.loop;
    const first = song.measureStarts.indexOf(start);
    const last = song.measureStarts.filter((time) => time < end).length - 1;
    return `Powtarzam ${formatMeasures(first, last)}`;
  });
</script>

<svelte:window onkeydown={onKeydown} />

<div class="player on-stage" class:bare={settings.topBarHidden}>
  {#if settings.topBarHidden}
    <div><TopBarToggle /></div>
  {:else}
    <header class="bar">
      <button class="back" onclick={onexit}>← Utwory</button>
      <div class="title">
        <h1>{song?.title ?? 'Wczytywanie...'}</h1>
        {#if composer}<p>{composer}</p>{/if}
      </div>
      {#if player && song}
        <dl class="stats">
          <div><dt>Takt</dt><dd>{player.measure + 1} z {song.measureStarts.length}</dd></div>
          {#if player.setup.mode !== 'listen'}
            <div><dt>Trafione</dt><dd>{player.counts.hits}</dd></div>
            <div><dt>Błędy</dt><dd>{player.counts.misses + player.counts.wrong}</dd></div>
            <div><dt>Wynik</dt><dd>{formatPercent(liveScore)}</dd></div>
          {/if}
        </dl>
      {/if}
      <TopBarToggle />
    </header>
  {/if}

  <div class="stage">
    {#if player}
      <PianoCanvas
        engine={player.engine}
        {range}
        naming={settings.noteNaming}
        showNames={settings.showNoteNames}
        lookAheadSec={settings.lookAheadSec}
      />
      {#if player.countingIn}
        <p class="banner">Uwaga, odliczanie...</p>
      {:else if waitingFor}
        <p class="banner">Zagraj: {waitingFor}</p>
      {/if}
      {#if player.feedback && player.playing}
        {#key player.feedback.id}
          <p class="feedback {feedbackClass(player.feedback)}">{feedbackText(player.feedback)}</p>
        {/key}
      {/if}
      {#if player.results && trouble}
        <div class="overlay">
          <ResultsPanel
            summary={player.results}
            mode={player.setup.mode}
            {trouble}
            onpractice={(measure, count) => {
              player!.restart();
              loopMeasure(measure, count);
              player!.play();
            }}
            onflow={() => {
              player!.reconfigure({ mode: 'flow' });
              player!.restart();
              player!.play();
            }}
            onretry={() => {
              player!.restart();
              player!.play();
            }}
            onslower={() => {
              changeSpeed(-0.1);
              player!.restart();
              player!.play();
            }}
            onclose={() => player!.restart()}
          />
        </div>
      {:else if !player.playing && !player.countingIn && !showSettings}
        <div class="overlay">
          <button class="big-play primary" onclick={() => player!.play()}>Graj</button>
        </div>
      {/if}
      <!-- Over the stage instead of below it, so opening the settings never squeezes the notes or moves the controls. -->
      {#if showSettings}
        <div class="sheet">
          <PracticeSettings {player} />
        </div>
      {/if}
    {/if}
  </div>

  {#if player && song}
    <footer class="controls">
      <Timeline
        position={player.position}
        duration={song.durationSec}
        measureStarts={song.measureStarts}
        loop={player.loop}
        onseek={(position) => player!.seek(position)}
      />
      <div class="deck">
        <div class="transport">
          <button onclick={() => player!.seek(player!.loop?.start ?? 0)}>Od początku</button>
          <button onclick={() => stepMeasure(-1)} aria-label="Takt wstecz">‹ Takt</button>
          <button class="primary" onclick={() => (player!.playing || player!.countingIn ? player!.pause() : player!.play())}>
            {player.playing || player.countingIn ? 'Pauza' : 'Graj'}
          </button>
          <button onclick={() => stepMeasure(1)} aria-label="Takt dalej">Takt ›</button>
        </div>
        <Stepper
          label="Tempo"
          value={player.setup.speed}
          min={MIN_SPEED}
          max={MAX_SPEED}
          step={0.05}
          format={(speed) => `Tempo ${formatPercent(speed)} · ${Math.round(song.bpm * speed)} BPM`}
          onchange={(speed) => player!.setSpeed(speed)}
        />
        <div class="loop" role="status">
          {#if loopLabel}
            <span class="loop-on">{loopLabel}</span>
            <button onclick={extendLoop}>+ takt</button>
            <button onclick={() => player!.setLoop(null)}>Wyłącz</button>
          {:else}
            <button class="wide" onclick={() => loopMeasure(player!.measure)}>Powtarzaj ten takt</button>
          {/if}
        </div>
        <button class:primary={showSettings} aria-expanded={showSettings} onclick={() => (showSettings = !showSettings)}>
          {showSettings ? 'Zamknij ustawienia' : 'Ustawienia ćwiczenia'}
        </button>
      </div>
    </footer>
  {/if}
</div>

<style>
  .player {
    height: 100dvh;
    display: grid;
    grid-template-rows: auto 1fr auto;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 8px 12px;
    border-bottom: var(--rule-thin);
    flex-wrap: wrap;
  }

  .title {
    flex: 1;
    min-width: 160px;
  }

  h1 {
    font-size: 22px;
  }

  .title p {
    color: var(--fg-soft);
    font-size: var(--small);
  }

  .stats {
    display: flex;
    gap: 20px;
    margin: 0;
  }

  dt {
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--fg-soft);
  }

  dd {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .stage {
    position: relative;
    min-height: 0;
  }

  .overlay {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--bg) 60%, transparent);
  }

  .big-play {
    font-size: 28px;
    min-height: 80px;
    padding: 0 56px;
  }

  .banner {
    position: absolute;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--surface);
    border: var(--rule);
    border-left: 6px solid var(--accent);
    padding: 8px 16px;
    font-weight: 700;
    font-size: 20px;
  }

  /* Below the tab of the folded top bar. */
  .bare .banner {
    top: 44px;
  }

  .feedback {
    position: absolute;
    top: 12px;
    right: 12px;
    padding: 6px 12px;
    font-weight: 700;
    background: var(--surface);
    border-left: 6px solid;
    animation: fade 0.9s forwards;
  }

  .feedback.hit {
    border-color: var(--ok);
  }

  .feedback.off {
    border-color: var(--pressed);
  }

  .feedback.wrong {
    border-color: var(--miss);
  }

  @keyframes fade {
    70% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }

  .controls {
    display: grid;
    gap: 8px;
    padding: 8px 12px 12px;
    border-top: var(--rule-thin);
  }

  .sheet {
    position: absolute;
    inset: 0;
    overflow: auto;
    background: var(--surface);
  }

  /* Fixed grid: buttons keep their place whatever they say, so nothing jumps while playing. */
  .deck {
    display: grid;
    gap: 8px;
  }

  .transport {
    display: grid;
    grid-template-columns: 1.2fr 1fr 1.4fr 1fr;
  }

  .transport button,
  .loop button {
    margin-right: calc(-1 * var(--rule-width));
    padding: 0 8px;
  }

  .loop {
    display: grid;
    grid-template-columns: 1.6fr 1fr 1fr;
    min-height: var(--touch);
  }

  .loop .wide {
    grid-column: 1 / -1;
  }

  .loop-on {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 8px;
    font-weight: 700;
    background: var(--accent);
    color: var(--on-accent);
    text-align: center;
    line-height: 1.2;
  }

  @media (min-width: 1000px) {
    .deck {
      grid-template-columns: 2.4fr 1.6fr 1.6fr 1fr;
      align-items: stretch;
    }
  }
</style>
