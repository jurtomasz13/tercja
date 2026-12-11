<script lang="ts">
  import { MODE_LABELS, type PracticeMode, type PracticeSummary } from '../../practice/engine';
  import { accuracy, MEDAL_LABELS, MEDAL_MIN_SCORE, medalFor, READY_FOR_FLOW_ACCURACY, rhythm, score } from '../../practice/score';
  import { worstStretch, type MeasureTrouble } from '../../progress/stats';
  import { formatMeasures, formatPercent } from '../format';
  import MeasureStrip from './MeasureStrip.svelte';

  interface Props {
    summary: PracticeSummary;
    mode: PracticeMode;
    trouble: MeasureTrouble;
    onpractice: (measure: number, count: number) => void;
    onflow: () => void;
    onretry: () => void;
    onslower: () => void;
    onclose: () => void;
  }

  let { summary, mode, trouble, onpractice, onflow, onretry, onslower, onclose }: Props = $props();

  const value = $derived(score(summary));
  const medal = $derived(mode === 'flow' ? medalFor(value) : null);
  const stretch = $derived(worstStretch(trouble));
</script>

<section class="results" aria-labelledby="results-title">
  <p class="label">Koniec utworu</p>
  <h2 id="results-title">Wynik {formatPercent(value)}</h2>
  {#if mode === 'wait'}
    <p class="muted">W trybie "{MODE_LABELS.wait}" rytm nie jest sprawdzany, więc medal zdobywa się w trybie "{MODE_LABELS.flow}".</p>
  {:else if medal}
    <p class="medal">Medal: {MEDAL_LABELS[medal]}</p>
  {:else if value !== null}
    <p class="muted">
      {MEDAL_LABELS.bronze} jest od {formatPercent(MEDAL_MIN_SCORE.bronze)}. Spróbuj wolniej albo ćwicz fragment w pętli.
    </p>
  {/if}

  <dl>
    <div><dt>Nuty</dt><dd>{formatPercent(accuracy(summary))}</dd></div>
    {#if mode === 'flow'}
      <div><dt>Rytm</dt><dd>{formatPercent(rhythm(summary))}</dd></div>
    {:else}
      <div><dt>Zawahania</dt><dd>{summary.hesitations}</dd></div>
    {/if}
    <div><dt>Trafione nuty</dt><dd>{summary.hits}</dd></div>
    <div><dt>Pominięte / złe klawisze</dt><dd>{summary.misses} / {summary.wrong}</dd></div>
    {#if mode === 'flow'}
      <div><dt>Za wcześnie / za późno</dt><dd>{summary.early} / {summary.late}</dd></div>
    {/if}
  </dl>
  <p class="muted">
    {mode === 'flow'
      ? 'Nuty: ile klawiszy było dobrych. Rytm: jak blisko czasu nuty padły trafione klawisze. Wynik łączy jedno i drugie.'
      : 'Zawahanie to akord, na który utwór czekał dłużej niż jedno uderzenie.'}
  </p>

  {#if stretch}
    <div class="trouble">
      <p class="label">Kłopoty w ostatnich podejściach</p>
      <p>
        Najwięcej kłopotów: <strong>{formatMeasures(stretch.first, stretch.last)}</strong>, w {stretch.count} z {trouble.attempts}
        {trouble.attempts === 1 ? 'podejścia' : 'ostatnich podejść'}.
      </p>
      <button class="primary" onclick={() => onpractice(stretch.first, stretch.last - stretch.first + 1)}>Ćwicz w pętli</button>
      <MeasureStrip {trouble} onselect={(measure) => onpractice(measure, 1)} />
      <p class="muted">Ciemniejszy takt częściej miał błąd, nutę na granicy czasu albo zawahanie. Kliknij takt, żeby ćwiczyć go w pętli.</p>
    </div>
  {/if}

  {#if mode === 'wait' && (accuracy(summary) ?? 0) >= READY_FOR_FLOW_ACCURACY}
    <div class="trouble">
      <p>Nuty już znasz. Czas zagrać w tempie: wtedy aplikacja oceni też rytm.</p>
      <button class:primary={!stretch} onclick={onflow}>Graj w tempie</button>
    </div>
  {/if}

  <div class="row">
    <button class:primary={!stretch} onclick={onretry}>Zagraj jeszcze raz</button>
    <button onclick={onslower}>Jeszcze raz, wolniej</button>
    <button onclick={onclose}>Zamknij</button>
  </div>
</section>

<style>
  .results {
    background: var(--surface);
    border: var(--rule);
    border-top: 6px solid var(--accent);
    box-shadow: var(--shadow-overlay);
    padding: 24px;
    display: grid;
    gap: 14px;
    max-width: 560px;
    width: calc(100% - 32px);
    max-height: calc(100% - 32px);
    overflow: auto;
  }

  h2 {
    font-size: 44px;
  }

  .medal {
    font-weight: 700;
  }

  dl {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0;
    margin: 0;
    border-top: var(--rule-thin);
  }

  dl div {
    padding: 8px 0;
    border-bottom: var(--rule-thin);
  }

  dt {
    font-size: var(--small);
    color: var(--fg-soft);
  }

  dd {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .trouble {
    display: grid;
    gap: 8px;
  }
</style>
