<script lang="ts">
  interface Props {
    bars: Array<{ label: string; value: number; highlight?: boolean }>;
    /** Dashed line, for example the weekly goal. */
    goal?: number;
    /** Every how many bars a label is shown, counted back from the last bar. */
    labelEvery: number;
    description: string;
  }

  let { bars, goal, labelEvery, description }: Props = $props();

  const WIDTH = 600;
  const HEIGHT = 160;
  const max = $derived(Math.max(goal ?? 0, ...bars.map((bar) => bar.value), 1));
  const step = $derived(WIDTH / bars.length);
  const y = (value: number) => HEIGHT - (value / max) * HEIGHT;
</script>

<figure>
  <svg viewBox="0 0 {WIDTH} {HEIGHT + 20}" role="img" aria-label={description}>
    {#each bars as bar, index (bar.label)}
      <rect
        x={index * step + 2}
        y={y(bar.value)}
        width={Math.max(1, step - 4)}
        height={HEIGHT - y(bar.value)}
        class:highlight={bar.highlight}
      >
        <title>{bar.label}: {Math.round(bar.value)}</title>
      </rect>
      {#if (bars.length - 1 - index) % labelEvery === 0}
        <text x={index * step + step / 2} y={HEIGHT + 18}>{bar.label}</text>
      {/if}
    {/each}
    {#if goal}
      <line x1="0" x2={WIDTH} y1={y(goal)} y2={y(goal)} />
    {/if}
    <line class="base" x1="0" x2={WIDTH} y1={HEIGHT} y2={HEIGHT} />
  </svg>
</figure>

<style>
  figure {
    margin: 0;
  }

  svg {
    width: 100%;
    height: auto;
    display: block;
  }

  rect {
    fill: var(--fg);
  }

  rect.highlight {
    fill: var(--accent);
  }

  line {
    stroke: var(--accent);
    stroke-width: 2;
    stroke-dasharray: 6 4;
  }

  line.base {
    stroke: var(--fg);
    stroke-dasharray: none;
  }

  text {
    font-size: 16px;
    text-anchor: middle;
    fill: var(--fg-soft);
  }
</style>
