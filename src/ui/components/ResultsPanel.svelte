<script lang="ts">
  import type { PracticeSummary } from '../../practice/engine';
  import { accuracy, MEDAL_LABELS, MEDAL_MIN_ACCURACY, medalFor } from '../../practice/score';
  import { formatPercent } from '../format';

  interface Props {
    summary: PracticeSummary;
    onpractice: (measure: number) => void;
    onretry: () => void;
    onslower: () => void;
    onclose: () => void;
  }

  let { summary, onpractice, onretry, onslower, onclose }: Props = $props();

  const value = $derived(accuracy(summary));
  const medal = $derived(medalFor(value));
</script>

<section class="results" aria-labelledby="results-title">
  <p class="label">Koniec utworu</p>
  <h2 id="results-title">{formatPercent(value)} poprawnie</h2>
  {#if medal}
    <p class="medal">Medal: {MEDAL_LABELS[medal]}</p>
  {:else if value !== null}
    <p class="muted">
      {MEDAL_LABELS.bronze} jest od {formatPercent(MEDAL_MIN_ACCURACY.bronze)}. Spróbuj wolniej albo ćwicz fragment w pętli.
    </p>
  {/if}

  <dl>
    <div><dt>Trafione nuty</dt><dd>{summary.hits}</dd></div>
    <div><dt>Pominięte nuty</dt><dd>{summary.misses}</dd></div>
    <div><dt>Złe klawisze</dt><dd>{summary.wrong}</dd></div>
    <div><dt>Za wcześnie / za późno</dt><dd>{summary.early} / {summary.late}</dd></div>
  </dl>

  {#if summary.weakMeasures.length > 0}
    <div class="weak">
      <p class="label">Najwięcej błędów</p>
      <div class="row">
        {#each summary.weakMeasures as measure (measure)}
          <button onclick={() => onpractice(measure)}>Ćwicz takt {measure + 1}</button>
        {/each}
      </div>
    </div>
  {/if}

  <div class="row">
    <button class="primary" onclick={onretry}>Zagraj jeszcze raz</button>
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

  .weak {
    display: grid;
    gap: 8px;
  }
</style>
