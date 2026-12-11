<script lang="ts" generics="T extends string | number">
  interface Props {
    label: string;
    /** A description is shown under the group for the chosen option, so the player knows what it does. */
    options: Array<{ value: T; label: string; description?: string }>;
    value: T;
    onchange: (value: T) => void;
  }

  let { label, options, value, onchange }: Props = $props();

  // Up to four options share one row; more form two even rows, so no button is left alone on a line.
  const columns = $derived(options.length <= 4 ? options.length : Math.ceil(options.length / 2));
  const described = $derived(options.some((option) => option.description));
  const description = $derived(options.find((option) => option.value === value)?.description ?? '');
</script>

<fieldset>
  <legend class="label">{label}</legend>
  <div class="options" style:--columns={columns}>
    {#each options as option (option.value)}
      <button type="button" class:selected={option.value === value} aria-pressed={option.value === value} onclick={() => onchange(option.value)}>
        <span class="lamp" aria-hidden="true"></span>
        {option.label}
      </button>
    {/each}
  </div>
  {#if described}
    <p class="description muted">{description}</p>
  {/if}
</fieldset>

<style>
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
    align-content: start;
    min-width: 0;
  }

  legend {
    padding: 0;
    margin-bottom: 6px;
  }

  .options {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  }

  /* Neighbouring buttons share one border line. */
  .options button {
    margin-right: calc(-1 * var(--rule-width));
    margin-bottom: calc(-1 * var(--rule-width));
    /* The lamp has its own row at the top, so lamps line up whether a label takes one line or two. */
    display: grid;
    grid-template-rows: 4px 1fr;
    justify-items: center;
    align-items: center;
    gap: 6px;
    min-height: 64px;
    padding: 8px 6px;
    white-space: normal;
    text-wrap: balance;
    text-align: center;
    line-height: 1.2;
  }

  .options button.selected {
    position: relative;
    background: var(--primary);
    border-color: var(--primary);
    color: var(--on-primary);
  }

  .lamp {
    width: 22px;
    height: 4px;
    background: var(--line-strong);
  }

  .selected .lamp {
    background: var(--on-primary);
  }

  /* Three lines are always reserved, so switching options does not move the controls below. */
  .description {
    margin: 0;
    min-height: 3lh;
    font-size: var(--small);
  }
</style>
