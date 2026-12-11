<script lang="ts">
  import type { MeasureTrouble } from '../../progress/stats';

  interface Props {
    trouble: MeasureTrouble;
    onselect: (measure: number) => void;
  }

  let { trouble, onselect }: Props = $props();

  /** Strongest shade stays light enough for the measure number to read on it. */
  const MAX_SHADE = 70;
</script>

<div class="strip" role="group" aria-label="Takty utworu, ciemniejsze miały więcej kłopotów">
  {#each trouble.counts as count, measure (measure)}
    <button
      style:--shade="{Math.round((count / Math.max(1, trouble.attempts)) * MAX_SHADE)}%"
      aria-label="Takt {measure + 1}: kłopot w {count} z {trouble.attempts}"
      onclick={() => onselect(measure)}
    >
      {measure + 1}
    </button>
  {/each}
</div>

<style>
  .strip {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
    max-height: 132px;
    overflow-y: auto;
  }

  button {
    min-height: 40px;
    padding: 0;
    margin: 0 calc(-1 * var(--rule-width)) calc(-1 * var(--rule-width)) 0;
    font-size: var(--small);
    font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, var(--miss) var(--shade), var(--surface));
  }
</style>
