<script lang="ts">
  import type { Loop } from '../../practice/engine';
  import { formatClock } from '../format';

  interface Props {
    position: number;
    duration: number;
    measureStarts: number[];
    loop: Loop | null;
    onseek: (position: number) => void;
  }

  let { position, duration, measureStarts, loop, onseek }: Props = $props();

  const percent = (time: number) => `${(time / duration) * 100}%`;
  const measureStep = $derived(Math.max(1, Math.ceil(measureStarts.length / 16)));
</script>

<div class="timeline">
  <span class="time">{formatClock(position)}</span>
  <div class="track">
    {#if loop}
      <div class="loop" style:left={percent(loop.start)} style:width={percent(loop.end - loop.start)}></div>
    {/if}
    {#each measureStarts as start, index (index)}
      {#if index % measureStep === 0}
        <span class="measure" style:left={percent(start)}>{index + 1}</span>
      {/if}
    {/each}
    <input
      type="range"
      min="0"
      max={duration}
      step="0.05"
      value={position}
      aria-label="Miejsce w utworze"
      oninput={(event) => onseek(Number(event.currentTarget.value))}
    />
  </div>
  <span class="time">{formatClock(duration)}</span>
</div>

<style>
  .timeline {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 12px;
    align-items: center;
  }

  .time {
    font-variant-numeric: tabular-nums;
    font-size: var(--small);
  }

  .track {
    position: relative;
    height: 40px;
  }

  .loop {
    position: absolute;
    top: 0;
    bottom: 0;
    background: color-mix(in srgb, var(--accent) 45%, transparent);
    border-left: 2px solid var(--accent);
    border-right: 2px solid var(--accent);
  }

  .measure {
    position: absolute;
    top: 0;
    font-size: 10px;
    color: var(--fg-soft);
    transform: translateX(-50%);
  }

  input {
    position: absolute;
    inset: 12px 0 0;
    width: 100%;
    margin: 0;
    min-height: 28px;
  }
</style>
