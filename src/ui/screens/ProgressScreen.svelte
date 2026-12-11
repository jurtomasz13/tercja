<script lang="ts">
  import { onMount } from 'svelte';
  import { listSongs, type SongRecord } from '../../library/songs';
  import { HANDS_LABELS, MODE_LABELS } from '../../practice/engine';
  import { accuracy, MEDAL_LABELS, medalFor, score } from '../../practice/score';
  import { listSessions, MIN_SESSION_SEC, type SessionRecord } from '../../progress/sessions';
  import {
    dayKey,
    measureTrouble,
    practiceByDay,
    practiceDaysByWeek,
    practiceThisWeek,
    songProgress,
    totalMinutes,
    TROUBLE_ATTEMPTS,
    TYPICAL_ATTEMPTS,
    weekStreak,
    worstStretch,
  } from '../../progress/stats';
  import { settings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { formatAttempts, formatDateTime, formatDay, formatMeasures, formatMinutes, formatPercent } from '../format';
  import BarChart from '../components/BarChart.svelte';
  import LineChart from '../components/LineChart.svelte';

  const HISTORY_LIMIT = 40;
  const WEEKS_SHOWN = 12;
  const WEEKDAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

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

  const goal = $derived(settings.weeklyGoalDays);
  const thisWeek = $derived(practiceThisWeek(sessions, now));
  const daysThisWeek = $derived(thisWeek.filter((day) => day.minutes > 0).length);
  const weeks = $derived(practiceDaysByWeek(sessions, now, WEEKS_SHOWN));
  const days = $derived(practiceByDay(sessions, now, 30));
  const lastSevenDays = $derived(days.slice(-7).reduce((sum, day) => sum + day.minutes, 0));
  const progress = $derived(songProgress(sessions));
  const titleOf = (songId: string) =>
    songs.find((song) => song.id === songId)?.title ?? sessions.find((session) => session.songId === songId)?.songTitle ?? '';
  const ranked = $derived([...progress.entries()].sort((a, b) => b[1].lastPlayedAt - a[1].lastPlayedAt));
  const selected = $derived(selectedSongId ? progress.get(selectedSongId) : undefined);
  const selectedStretch = $derived.by(() => {
    const songSessions = sessions.filter((session) => session.songId === selectedSongId);
    const measureCount = Math.max(-1, ...songSessions.flatMap((session) => session.troubleMeasures ?? [])) + 1;
    const trouble = measureTrouble(songSessions, measureCount);
    const stretch = worstStretch(trouble);
    if (!stretch) return null;
    return `${formatMeasures(stretch.first, stretch.last)}, w ${stretch.count} z ${trouble.attempts}`;
  });
</script>

<div class="page">
  <header>
    <p class="label">Postępy</p>
    <h2>Jak Ci idzie</h2>
  </header>

  <div class="tiles">
    <div class="tile">
      <span class="label">Ten tydzień</span>
      <strong>{daysThisWeek} z {goal} dni</strong>
      <ol class="week" aria-label="Dni tego tygodnia z ćwiczeniem">
        {#each thisWeek as day, index (day.day)}
          <li class:done={day.minutes > 0} class:today={day.day === dayKey(now)}>{WEEKDAYS[index]}</li>
        {/each}
      </ol>
    </div>
    <div class="tile">
      <span class="label">Tygodnie z celem</span>
      <strong>{weekStreak(sessions, now, goal)}</strong>
      <span class="muted">z rzędu, cel {goal} dni w tygodniu</span>
    </div>
    <div class="tile">
      <span class="label">Ostatnie 7 dni</span>
      <strong>{formatMinutes(lastSevenDays)}</strong>
    </div>
    <div class="tile">
      <span class="label">Łącznie</span>
      <strong>{formatMinutes(totalMinutes(sessions))}</strong>
      <span class="muted">{formatAttempts(sessions.length)}</span>
    </div>
  </div>

  <section class="panel">
    <h3>Dni ćwiczenia w tygodniu, ostatnie {WEEKS_SHOWN} tygodni</h3>
    <BarChart
      description="Liczba dni z ćwiczeniem w kolejnych tygodniach"
      {goal}
      labelEvery={4}
      bars={weeks.map((week, index) => ({ label: formatDay(week.week), value: week.days, highlight: index === weeks.length - 1 }))}
    />
    <p class="muted">Przerywana linia to cel ({goal} dni w tygodniu), zmienisz go w ustawieniach ćwiczenia. Podpis to poniedziałek tygodnia.</p>
  </section>

  <section class="panel">
    <h3>Minuty ćwiczenia, ostatnie 30 dni</h3>
    <BarChart
      description="Minuty ćwiczenia w kolejnych dniach"
      labelEvery={7}
      bars={days.map((day) => ({ label: formatDay(day.day), value: day.minutes, highlight: day.day === dayKey(now) }))}
    />
  </section>

  <section class="panel">
    <h3>Utwory</h3>
    {#if ranked.length === 0}
      <p class="empty">Tu pojawią się utwory, gdy zagrasz pierwszy (podejście musi trwać co najmniej {MIN_SESSION_SEC} sekund).</p>
    {:else}
      <div class="scroll">
        <table>
          <thead>
            <tr><th>Utwór</th><th>Podejścia</th><th>Najlepiej</th><th>Zwykle</th><th>Ostatnio</th><th></th></tr>
          </thead>
          <tbody>
            {#each ranked as [songId, item] (songId)}
              {@const medal = medalFor(item.bestScore)}
              <tr class:selected={songId === selectedSongId}>
                <td>{titleOf(songId)}</td>
                <td>{item.attempts}</td>
                <td>{formatPercent(item.bestScore)}{medal ? ` (${MEDAL_LABELS[medal]})` : ''}</td>
                <td>{formatPercent(item.typicalScore)}</td>
                <td>{formatDateTime(item.lastPlayedAt)}</td>
                <td><button onclick={() => (selectedSongId = songId)}>Szczegóły</button></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="muted">
        Najlepiej i Zwykle liczą tylko podejścia w trybie "{MODE_LABELS.flow}" zagrane do końca. Zwykle to środkowy wynik
        z {TYPICAL_ATTEMPTS} ostatnich takich podejść, mniej zależny od jednego szczęśliwego razu.
      </p>
    {/if}
    {#if selected && selectedSongId}
      <h3>{titleOf(selectedSongId)}</h3>
      <dl class="facts">
        <div><dt>Najlepszy wynik</dt><dd>{formatPercent(selected.bestScore)}</dd></div>
        <div><dt>Zwykle</dt><dd>{formatPercent(selected.typicalScore)}</dd></div>
        <div><dt>Pierwsze podejście dnia</dt><dd>{formatPercent(selected.firstOfDayScore)}</dd></div>
        <div>
          <dt>Ostatnio w trybie "{MODE_LABELS.wait}"</dt>
          <dd>
            {selected.lastWait
              ? `${formatPercent(accuracy(selected.lastWait))} nut, zawahania: ${selected.lastWait.hesitations ?? '-'}`
              : '-'}
          </dd>
        </div>
        <div><dt>Najwięcej kłopotów ({TROUBLE_ATTEMPTS} ostatnich podejść)</dt><dd>{selectedStretch ?? '-'}</dd></div>
      </dl>
      <p class="muted">
        Pierwsze podejście dnia pokazuje, co zostało w pamięci od poprzedniego ćwiczenia. Kłopoty w poszczególnych taktach
        zobaczysz i przećwiczysz w pętli po zagraniu utworu.
      </p>
      {#if selected.history.length > 0}
        <h4>Wynik w kolejnych podejściach w tempie</h4>
        <LineChart
          description="Wynik w kolejnych podejściach w trybie gry w tempie"
          levels={[0, 0.5, 0.8, 1]}
          values={selected.history.map((point) => point.score)}
        />
        <h4>Tempo w tych samych podejściach</h4>
        <LineChart
          description="Tempo w kolejnych podejściach w trybie gry w tempie"
          levels={[0, 0.5, 1, 1.5]}
          values={selected.history.map((point) => point.speed)}
        />
        <p class="muted">Spadek wyniku po przyspieszeniu jest normalny: porównuj wyniki przy tym samym tempie.</p>
      {/if}
    {/if}
  </section>

  <section class="panel">
    <h3>Historia grania</h3>
    {#if sessions.length === 0}
      <p class="empty">Jeszcze nic tu nie ma.</p>
    {:else}
      <div class="scroll">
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
                <td>{session.mode === 'free' ? '' : formatPercent(score(session))}{session.finished ? '' : ' (przerwane)'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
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

  .week {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 11px;
    text-align: center;
  }

  .week li {
    padding: 4px 0;
    border: var(--rule-thin);
    margin-right: -1px;
    color: var(--fg-soft);
  }

  .week li.done {
    background: var(--accent);
    color: var(--on-accent);
  }

  .week li.today {
    font-weight: 700;
  }

  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
    margin: 0;
  }

  .facts div {
    padding: 8px 0;
    border-bottom: var(--rule-thin);
  }

  .facts dt {
    font-size: var(--small);
    color: var(--fg-soft);
  }

  .facts dd {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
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

  .scroll {
    overflow-x: auto;
  }
</style>
