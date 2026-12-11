<script lang="ts">
  import { onMount } from 'svelte';
  import { seedBuiltinSongs } from './library/songs';
  import { connectIfAllowed, midi } from './midi/midiAccess.svelte';
  import { loadSettings, settings } from './settings/settings.svelte';
  import { attempt, errorBar } from './ui/errors.svelte';
  import { applyTheme } from './ui/theme';
  import TopBarToggle from './ui/components/TopBarToggle.svelte';
  import FreePlayScreen from './ui/screens/FreePlayScreen.svelte';
  import LibraryScreen from './ui/screens/LibraryScreen.svelte';
  import PlayerScreen from './ui/screens/PlayerScreen.svelte';
  import ProgressScreen from './ui/screens/ProgressScreen.svelte';
  import SettingsScreen, { type SettingsSection } from './ui/screens/SettingsScreen.svelte';

  type Screen = { name: 'library' } | { name: 'player'; songId: string } | { name: 'free' } | { name: 'progress' } | { name: 'settings'; section: SettingsSection };

  const tabs = [
    { name: 'library', label: 'Utwory' },
    { name: 'free', label: 'Wolna gra' },
    { name: 'progress', label: 'Postępy' },
    { name: 'settings', label: 'Ustawienia' },
  ] as const;

  let screen: Screen = $state({ name: 'library' });
  let ready = $state(false);
  // Changing the key re-creates the screens after a backup is loaded, so they read the new data.
  let dataVersion = $state(0);

  onMount(() => {
    void attempt(async () => {
      await loadSettings();
      await seedBuiltinSongs();
    }).finally(() => (ready = true));
    void attempt(connectIfAllowed);
  });

  $effect(() => applyTheme(settings.theme));

  const pianoLabel = $derived.by(() => {
    if (midi.devices.length > 0) return `Pianino: ${midi.devices[0]}`;
    if (midi.status === 'unsupported') return 'Ta przeglądarka nie obsługuje pianina';
    if (midi.status === 'ready') return 'Pianino niepodłączone';
    return 'Połącz z pianinem';
  });
  const pianoConnected = $derived(midi.devices.length > 0);
</script>

{#if screen.name === 'player'}
  {#key screen.songId}
    <PlayerScreen songId={screen.songId} onexit={() => (screen = { name: 'library' })} />
  {/key}
{:else}
  {#if settings.topBarHidden}
    <!-- Keeps the first grid row, so full-height screens still fill the rest. -->
    <div><TopBarToggle /></div>
  {:else}
    <header class="top">
      <span class="brand"><span class="mark" aria-hidden="true"></span>Tercja</span>
      <nav aria-label="Główne">
        {#each tabs as tab (tab.name)}
          <button class:active={screen.name === tab.name} aria-current={screen.name === tab.name ? 'page' : undefined} onclick={() => (screen = tab.name === 'settings' ? { name: 'settings', section: 'piano' } : { name: tab.name })}>
            {tab.label}
          </button>
        {/each}
      </nav>
      <button
        class="piano"
        class:connected={pianoConnected}
        onclick={() => (screen = { name: 'settings', section: 'piano' })}
      >
        <span class="dot" aria-hidden="true"></span>{pianoLabel}
      </button>
      <TopBarToggle />
    </header>
  {/if}

  <main>
    {#if ready}
      {#key dataVersion}
        {#if screen.name === 'library'}
          <LibraryScreen onplay={(songId) => (screen = { name: 'player', songId })} onopensettings={() => (screen = { name: 'settings', section: 'songs' })} />
        {:else if screen.name === 'free'}
          <FreePlayScreen />
        {:else if screen.name === 'progress'}
          <ProgressScreen />
        {:else if screen.name === 'settings'}
          <SettingsScreen section={screen.section} onsection={(section) => (screen = { name: 'settings', section })} ondataimported={() => dataVersion++} />
        {/if}
      {/key}
    {:else}
      <p class="page">Wczytywanie...</p>
    {/if}
  </main>
{/if}

{#if errorBar.message}
  <div class="error" role="alert">
    <p>{errorBar.message}</p>
    <button onclick={() => (errorBar.message = null)}>Zamknij</button>
  </div>
{/if}

<style>
  .top {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: stretch;
    background: var(--bar);
    color: var(--on-bar);
    border-bottom: 1px solid var(--bar-line);
    min-height: 64px;
    flex-wrap: wrap;
  }

  .brand {
    font-family: var(--font-display);
    letter-spacing: var(--display-tracking);
    font-size: 24px;
    font-weight: 700;
    padding: 0 24px 0 20px;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  /* Two bars a third apart: the "tercja" the app is named after. */
  .mark {
    width: 14px;
    height: 22px;
    background: linear-gradient(to bottom, var(--accent) 0 6px, transparent 6px 16px, var(--accent) 16px);
  }

  nav {
    display: flex;
    flex: 1;
    overflow-x: auto;
  }

  nav button,
  .piano {
    background: transparent;
    color: inherit;
    border: 0;
    min-height: 64px;
    padding: 0 18px;
  }

  nav button {
    color: color-mix(in srgb, var(--on-bar) 70%, transparent);
  }

  nav button:hover,
  .piano:hover {
    background: color-mix(in srgb, var(--on-bar) 8%, transparent);
    color: var(--on-bar);
  }

  nav button.active {
    color: var(--on-bar);
    box-shadow: inset 0 -3px 0 var(--accent);
  }

  .piano {
    font-weight: 500;
    border-left: 1px solid var(--bar-line);
  }

  .dot {
    width: 10px;
    height: 10px;
    background: var(--pressed);
  }

  .connected .dot {
    background: var(--ok);
  }

  .error {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: 16px;
    z-index: 20;
    max-width: 760px;
    margin: 0 auto;
    display: flex;
    gap: 16px;
    align-items: center;
    background: var(--surface);
    color: var(--fg);
    border: var(--rule);
    border-left: 8px solid var(--miss);
    box-shadow: var(--shadow-overlay);
    padding: 12px 16px;
  }

  .error p {
    flex: 1;
  }

  /* Phones: brand and piano status on the first row, the four tabs share the full width below. */
  @media (max-width: 720px) {
    .brand {
      font-size: 20px;
      padding: 0 12px;
    }

    .piano {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      justify-content: flex-end;
      min-height: var(--touch);
      padding: 0 12px;
      border-left: 0;
    }

    nav {
      order: 1;
      flex-basis: 100%;
      border-top: 1px solid var(--bar-line);
    }

    nav button {
      flex: 1;
      min-height: var(--touch);
      padding: 0 4px;
      font-size: 15px;
    }
  }
</style>
