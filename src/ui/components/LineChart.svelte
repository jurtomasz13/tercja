<script lang="ts">
  interface Props {
    /** Oldest first. */
    values: number[];
    /** Values of the grid lines, shown as percent; the highest is the top of the chart. */
    levels: number[];
    description: string;
  }

  let { values, levels, description }: Props = $props();

  const WIDTH = 600;
  const HEIGHT = 180;
  const LEFT = 40;
  const x = (index: number) => LEFT + (values.length < 2 ? 0 : (index / (values.length - 1)) * (WIDTH - LEFT - 10));
  const top = $derived(Math.max(...levels));
  const y = (value: number) => 10 + (1 - value / top) * (HEIGHT - 20);
  const points = $derived(values.map((value, index) => `${x(index)},${y(value)}`).join(' '));
</script>

<svg viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label={description}>
  {#each levels as level (level)}
    <line x1={LEFT} x2={WIDTH} y1={y(level)} y2={y(level)} />
    <text x={LEFT - 6} y={y(level) + 4}>{Math.round(level * 100)}%</text>
  {/each}
  <polyline {points} />
  {#each values as value, index (index)}
    <rect x={x(index) - 4} y={y(value) - 4} width="8" height="8" />
  {/each}
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    display: block;
  }

  line {
    stroke: var(--line);
    stroke-width: 1;
  }

  text {
    font-size: 16px;
    text-anchor: end;
    fill: var(--fg-soft);
  }

  polyline {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
  }

  rect {
    fill: var(--fg);
  }
</style>
