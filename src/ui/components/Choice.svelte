<script lang="ts" generics="T extends string | number">
  interface Props {
    label: string;
    options: Array<{ value: T; label: string; hint?: string }>;
    value: T;
    onchange: (value: T) => void;
  }

  let { label, options, value, onchange }: Props = $props();
</script>

<fieldset>
  <legend class="label">{label}</legend>
  <div class="options">
    {#each options as option (option.value)}
      <button
        type="button"
        class:selected={option.value === value}
        aria-pressed={option.value === value}
        title={option.hint}
        onclick={() => onchange(option.value)}
      >
        {option.label}
      </button>
    {/each}
  </div>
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
    display: flex;
    flex-wrap: wrap;
  }

  /* Neighbouring buttons share one border line. */
  .options button {
    margin-right: calc(-1 * var(--rule-width));
    margin-bottom: calc(-1 * var(--rule-width));
  }

  .options button.selected {
    position: relative;
    background: var(--primary);
    border-color: var(--primary);
    color: var(--on-primary);
  }
</style>
