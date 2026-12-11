<script lang="ts">
  interface Props {
    label: string;
    /** Without a description only the buttons and the value are shown, for tight control bars. */
    description?: string;
    value: number;
    min: number;
    max: number;
    step: number;
    /** The value as the player reads it, for example "+2 półtony". */
    format: (value: number) => string;
    onchange: (value: number) => void;
  }

  let { label, description, value, min, max, step, format, onchange }: Props = $props();

  let track: HTMLDivElement;
  // While a finger drags the bar the value lives here and is passed on only when the finger lifts, so a drag
  // across the transposition does not restart the practice at every semitone.
  let dragged: number | null = $state(null);
  const shown = $derived(dragged ?? value);
  const filled = $derived(((shown - min) / (max - min)) * 100);

  // Rounded, so repeated steps of 0.05 do not drift into values like 1.0500000000000003.
  function snap(next: number): number {
    return Math.min(max, Math.max(min, Number((Math.round(next / step) * step).toFixed(6))));
  }

  function stepTo(next: number): void {
    const snapped = snap(next);
    if (snapped !== value) onchange(snapped);
  }

  function valueAt(event: PointerEvent): number {
    const box = track.getBoundingClientRect();
    return snap(min + ((event.clientX - box.left) / box.width) * (max - min));
  }

  function onKeydown(event: KeyboardEvent): void {
    const delta = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    stepTo(value + delta);
  }
</script>

<div class="stepper" class:compact={!description}>
  {#if description}
    <div class="text">
      <span class="name">{label}</span>
      <span class="description">{description}</span>
    </div>
  {/if}
  <div class="controls">
    <button type="button" onclick={() => stepTo(value - step)} disabled={value <= min} aria-label={`${label}: mniej`}>−</button>
    <div
      class="track"
      bind:this={track}
      role="slider"
      tabindex="0"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={shown}
      aria-valuetext={format(shown)}
      onpointerdown={(event) => track.setPointerCapture(event.pointerId)}
      onpointermove={(event) => {
        if (track.hasPointerCapture(event.pointerId)) dragged = valueAt(event);
      }}
      onpointerup={(event) => {
        stepTo(dragged ?? valueAt(event));
        dragged = null;
      }}
      onpointercancel={() => (dragged = null)}
      onkeydown={onKeydown}
    >
      <span class="value">{format(shown)}</span>
      <!-- The same text again on the light fill, cut to the fill's width, so it stays readable on both parts. -->
      <span class="fill" style:clip-path={`inset(0 ${100 - filled}% 0 0)`} aria-hidden="true">
        <span class="value">{format(shown)}</span>
      </span>
    </div>
    <button type="button" onclick={() => stepTo(value + step)} disabled={value >= max} aria-label={`${label}: więcej`}>+</button>
  </div>
</div>

<style>
  .stepper {
    display: grid;
    gap: 8px;
    padding: 8px 12px;
    border: var(--rule);
    background: var(--surface);
    margin-bottom: calc(-1 * var(--rule-width));
  }

  .compact {
    padding: 0;
    border: 0;
    margin: 0;
    background: none;
  }

  .text {
    display: grid;
    gap: 2px;
    line-height: 1.25;
  }

  .name {
    font-weight: 600;
  }

  .description {
    font-size: var(--small);
    color: var(--fg-soft);
  }

  .controls {
    display: grid;
    grid-template-columns: var(--touch) 1fr var(--touch);
  }

  button {
    padding: 0;
    font-size: 22px;
  }

  /* The field keeps its size whatever it shows, so the buttons never move under the finger. */
  .track {
    position: relative;
    min-height: var(--touch);
    border-top: var(--rule);
    border-bottom: var(--rule);
    background: var(--field);
    cursor: ew-resize;
    /* A sideways drag moves the value; an up or down swipe still scrolls the page and changes nothing. */
    touch-action: pan-y;
    user-select: none;
  }

  .value {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: var(--fg);
  }

  .fill {
    position: absolute;
    inset: 0;
    background: var(--fg);
  }

  .fill .value {
    color: var(--bg);
  }
</style>
