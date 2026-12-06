<script lang="ts">
  import { settings, updateSettings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { THEMES } from '../theme';
</script>

<fieldset>
  <legend class="label">Motyw</legend>
  <div class="themes">
    {#each THEMES as theme (theme.value)}
      <!-- data-theme on the tile gives it that theme's colours, so each tile is a true preview. -->
      <button
        type="button"
        data-theme={theme.value}
        class:selected={settings.theme === theme.value}
        aria-pressed={settings.theme === theme.value}
        onclick={() => attempt(() => updateSettings({ theme: theme.value }))}
      >
        <span class="preview" aria-hidden="true">
          <span class="note right" style:height="70%"></span>
          <span class="note left" style:height="40%"></span>
          <span class="note right" style:height="55%"></span>
        </span>
        <span class="name">{theme.label}</span>
        <span class="hint">{theme.hint}</span>
      </button>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
  }

  legend {
    padding: 0;
    margin-bottom: 12px;
  }

  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 12px;
  }

  button {
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 2px;
    padding: 0 0 12px;
    white-space: normal;
    text-align: left;
    font-size: 17px;
    background: var(--bg);
    color: var(--fg);
    border: 1px solid var(--line-strong);
  }

  button:hover {
    background: var(--bg);
    border-color: var(--fg-soft);
  }

  button.selected {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
  }

  .preview {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    width: 100%;
    height: 52px;
    padding: 0 12px;
    margin-bottom: 8px;
    background: var(--stage);
    border-bottom: 4px solid var(--accent);
  }

  .note {
    width: 14px;
  }

  .right {
    background: var(--right-hand);
  }

  .left {
    background: var(--left-hand);
  }

  .name,
  .hint {
    padding: 0 12px;
  }

  .name {
    font-family: var(--font-display);
    letter-spacing: var(--display-tracking);
    font-size: 20px;
    font-weight: 700;
  }

  .hint {
    font-size: 14px;
    font-weight: 400;
    color: var(--fg-soft);
  }
</style>
