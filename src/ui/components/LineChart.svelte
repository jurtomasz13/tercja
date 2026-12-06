<script lang="ts">
  interface Props {
    /** Values from 0 to 1, oldest first. */
    values: number[];
    description: string;
  }

  let { values, description }: Props = $props();

  const WIDTH = 600;
  const HEIGHT = 180;
  const LEFT = 40;
  const x = (index: number) => LEFT + (values.length < 2 ? 0 : (index / (values.length - 1)) * (WIDTH - LEFT - 10));
  const y = (value: number) => 10 + (1 - value) * (HEIGHT - 20);
  const points = $derived(values.map((value, index) => `${x(index)},${y(value)}`).join(' '));
</script>

<svg viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label={description}>
  {#each [0, 0.5, 0.8, 1] as level (level)}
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
    font-size: 12px;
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
