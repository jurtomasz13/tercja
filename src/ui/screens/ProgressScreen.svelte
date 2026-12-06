<script lang="ts">
  import { onMount } from 'svelte';
  import { listSongs, type SongRecord } from '../../library/songs';
  import { HANDS_LABELS, MODE_LABELS } from '../../practice/engine';
  import { accuracy, MEDAL_LABELS, medalFor } from '../../practice/score';
  import { listSessions, MIN_SESSION_SEC, type SessionRecord } from '../../progress/sessions';
  import { dayKey, practiceByDay, songProgress, streak, totalMinutes } from '../../progress/stats';
  import { settings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { formatAttempts, formatDateTime, formatDays, formatMinutes, formatPercent } from '../format';
  import BarChart from '../components/BarChart.svelte';
  import LineChart from '../components/LineChart.svelte';

  const HISTORY_LIMIT = 40;

  let sessions: SessionRecord[] = $state.raw([]);
  let songs: SongRecord[] = $state.raw([]);
  let selectedSongId: string | null = $state(null);
  let now = $state(Date.now());

  onMount(() =>
    void attempt(async () => {
      [sessions, songs] = await Promise.all([listSessions(), listSongs()]);
      now = Date.now();
    }),
  );

  const days = $derived(practiceByDay(sessions, now, 30));
  const today = $derived(days[days.length - 1]?.minutes ?? 0);
  const week = $derived(days.slice(-7).reduce((sum, day) => sum + day.minutes, 0));
  const progress = $derived(songProgress(sessions));
  const titleOf = (songId: string) =>
    songs.find((song) => song.id === songId)?.title ?? sessions.find((session) => session.songId === songId)?.songTitle ?? '';
  const ranked = $derived([...progress.entries()].sort((a, b) => b[1].lastPlayedAt - a[1].lastPlayedAt));
  const selected = $derived(selectedSongId ? progress.get(selectedSongId) : undefined);
</script>

<div class="page">
  <header>
    <p class="label">Postępy</p>
    <h2>Jak Ci idzie</h2>
  </header>

  <div class="tiles">
    <div class="tile">
      <span class="label">Dziś</span>
      <strong>{Math.round(today)} z {settings.dailyGoalMin} min</strong>
      <div class="meter" aria-hidden="true"><span style:width="{Math.min(100, (today / settings.dailyGoalMin) * 100)}%"></span></div>
    </div>
    <div class="tile">
      <span class="label">Seria</span>
      <strong>{formatDays(streak(sessions, now))}</strong>
      <span class="muted">z rzędu z ćwiczeniem</span>
    </div>
    <div class="tile">
      <span class="label">Ostatnie 7 dni</span>
      <strong>{formatMinutes(week)}</strong>
    </div>
    <div class="tile">
      <span class="label">Łącznie</span>
      <strong>{formatMinutes(totalMinutes(sessions))}</strong>
      <span class="muted">{formatAttempts(sessions.length)}</span>
    </div>
  </div>

  <section class="panel">
    <h3>Minuty ćwiczenia, ostatnie 30 dni</h3>
    <BarChart
      description="Minuty ćwiczenia w kolejnych dniach"
      goal={settings.dailyGoalMin}
      bars={days.map((day) => ({ label: day.day.slice(8), value: day.minutes, highlight: day.day === dayKey(now) }))}
    />
    <p class="muted">Przerywana linia to cel dzienny ({settings.dailyGoalMin} min), zmienisz go w ustawieniach.</p>
  </section>

  <section class="panel">
    <h3>Utwory</h3>
    {#if ranked.length === 0}
      <p class="empty">Tu pojawią się utwory, gdy zagrasz pierwszy (podejście musi trwać co najmniej {MIN_SESSION_SEC} sekund).</p>
    {:else}
      <table>
        <thead>
          <tr><th>Utwór</th><th>Podejścia</th><th>Najlepiej</th><th>Ostatnio</th><th></th></tr>
        </thead>
        <tbody>
          {#each ranked as [songId, item] (songId)}
            {@const medal = medalFor(item.bestAccuracy)}
            <tr class:selected={songId === selectedSongId}>
              <td>{titleOf(songId)}</td>
              <td>{item.attempts}</td>
              <td>{formatPercent(item.bestAccuracy)}{medal ? ` (${MEDAL_LABELS[medal]})` : ''}</td>
              <td>{formatDateTime(item.lastPlayedAt)}</td>
              <td><button onclick={() => (selectedSongId = songId)} disabled={item.history.length === 0}>Wykres</button></td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
    {#if selected && selectedSongId}
      <h3>{titleOf(selectedSongId)}: wynik w kolejnych podejściach</h3>
      <LineChart description="Procent poprawnych nut w kolejnych podejściach" values={selected.history.map((point) => point.accuracy)} />
    {/if}
  </section>

  <section class="panel">
    <h3>Historia grania</h3>
    {#if sessions.length === 0}
      <p class="empty">Jeszcze nic tu nie ma.</p>
    {:else}
      <table>
        <thead>
          <tr><th>Kiedy</th><th>Co</th><th>Jak</th><th>Czas</th><th>Wynik</th></tr>
        </thead>
        <tbody>
          {#each sessions.slice(0, HISTORY_LIMIT) as session (session.id)}
            <tr>
              <td>{formatDateTime(session.startedAt)}</td>
              <td>{session.songTitle}</td>
              <td>
                {session.mode === 'free'
                  ? 'Wolna gra'
                  : `${MODE_LABELS[session.mode]}, ${HANDS_LABELS[session.hands].toLowerCase()}, tempo ${formatPercent(session.speed)}`}
              </td>
              <td>{formatMinutes(session.practiceSec / 60)}</td>
              <td>{session.mode === 'free' ? '' : formatPercent(accuracy(session))}{session.finished ? '' : ' (przerwane)'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </section>
</div>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    border: var(--rule);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .tile {
    padding: 16px;
    display: grid;
    gap: 4px;
    border-right: var(--rule-thin);
    border-bottom: var(--rule-thin);
  }

  .tile strong {
    font-family: var(--font-display);
    font-size: 28px;
  }

  .meter {
    height: 10px;
    border: var(--rule-thin);
  }

  .meter span {
    display: block;
    height: 100%;
    background: var(--accent);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }

  th {
    text-align: left;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--fg-soft);
    border-bottom: var(--rule);
    padding: 6px 8px 6px 0;
  }

  td {
    padding: 6px 8px 6px 0;
    border-bottom: var(--rule-thin);
  }

  tr.selected td {
    background: var(--bg-alt);
  }

  section {
    overflow-x: auto;
  }
</style>
