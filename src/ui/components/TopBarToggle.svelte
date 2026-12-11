<script lang="ts">
  import { settings, updateSettings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';

  const toggle = () => attempt(() => updateSettings({ topBarHidden: !settings.topBarHidden }));
</script>

<!-- Hidden: a small tab hanging from the top edge of the screen; shown: a button at the end of the bar. -->
{#if settings.topBarHidden}
  <button class="tab" aria-label="Pokaż górny pasek" aria-expanded="false" onclick={toggle}>▾</button>
{:else}
  <button class="fold" aria-label="Schowaj górny pasek" aria-expanded="true" title="Schowaj górny pasek" onclick={toggle}>▴</button>
{/if}

<style>
  button {
    font-size: 18px;
    line-height: 1;
    padding: 0;
  }

  .tab {
    position: fixed;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    z-index: 20;
    width: 72px;
    min-height: 32px;
    background: var(--surface);
    color: var(--fg);
    border: 1px solid var(--line-strong);
    border-top: 0;
  }

  .fold {
    min-width: var(--touch);
    background: transparent;
    color: inherit;
    border: 0;
  }
</style>
