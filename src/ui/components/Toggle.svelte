<script lang="ts">
  interface Props {
    label: string;
    description: string;
    checked: boolean;
    onchange: (checked: boolean) => void;
  }

  let { label, description, checked, onchange }: Props = $props();
</script>

<button type="button" class="toggle" class:on={checked} aria-pressed={checked} onclick={() => onchange(!checked)}>
  <span class="lamp" aria-hidden="true"></span>
  <span class="text">
    <span class="name">{label}</span>
    <span class="description">{description}</span>
  </span>
  <span class="state" aria-hidden="true">{checked ? 'WŁ.' : 'WYŁ.'}</span>
</button>

<style>
  .toggle {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 64px;
    padding: 8px 12px;
    white-space: normal;
    text-align: left;
    margin-bottom: calc(-1 * var(--rule-width));
  }

  .lamp {
    width: 14px;
    height: 14px;
    border: 2px solid var(--line-strong);
    background: transparent;
  }

  .on .lamp {
    border-color: var(--ok);
    background: var(--ok);
    box-shadow: 0 0 8px var(--ok);
  }

  .text {
    display: grid;
    gap: 2px;
    line-height: 1.25;
  }

  .description {
    font-size: var(--small);
    font-weight: 400;
    color: var(--fg-soft);
  }

  /* Fixed width, so the text beside it does not move when the state changes. */
  .state {
    width: 4.5ch;
    text-align: center;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--fg-soft);
  }

  .on .state {
    color: var(--ok);
  }
</style>
