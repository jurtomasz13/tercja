<script lang="ts">
  import { onMount } from 'svelte';
  import { addSong } from '../../library/songs';
  import { heldKeys, onKey } from '../../midi/keyInput';
  import { noteName } from '../../midi/noteNames';
  import { FreePlay } from '../../practice/freePlay.svelte';
  import { settings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { formatNotes } from '../format';
  import { keyRange } from '../keyboardLayout';
  import PianoCanvas from '../components/PianoCanvas.svelte';

  const freePlay = new FreePlay();
  let held: number[] = $state([]);
  let recorded: ArrayBuffer | null = $state.raw(null);
  let title = $state('');
  let savedMessage: string | null = $state(null);

  onMount(() => {
    const stop = onKey(() => (held = [...heldKeys.keys()].sort((a, b) => a - b)));
    return () => {
      stop();
      freePlay.dispose();
    };
  });

  function stopRecording(): void {
    recorded = freePlay.stopRecording();
    title = `Nagranie ${new Date().toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })}`;
    savedMessage = recorded ? null : 'Nic nie zostało nagrane, bo nie padł żaden dźwięk.';
  }

  async function save(): Promise<void> {
    await attempt(async () => {
      await addSong({ title: title.trim() || 'Nagranie', origin: { kind: 'recording' }, midi: recorded! });
      savedMessage = `Zapisano "${title.trim() || 'Nagranie'}" w bibliotece, w "Moje nagrania".`;
      recorded = null;
    });
  }
</script>

<div class="free">
  <div class="top page">
    <div>
      <p class="label">Wolna gra</p>
      <h2>Graj, co chcesz</h2>
      <p class="muted">Wciśnięte: {held.length ? held.map((pitch) => noteName(pitch, settings.noteNaming, true)).join(', ') : 'nic'}</p>
    </div>
    <div class="recorder">
      {#if freePlay.recording}
        <span class="rec">Nagrywam ({formatNotes(freePlay.recordedNotes)})</span>
        <button class="primary" onclick={stopRecording}>Zatrzymaj nagrywanie</button>
      {:else if recorded}
        <input type="text" bind:value={title} aria-label="Tytuł nagrania" />
        <button class="primary" onclick={save}>Zapisz w bibliotece</button>
        <button onclick={() => (recorded = null)}>Odrzuć</button>
      {:else}
        <button class="primary" onclick={() => freePlay.startRecording()}>Nagrywaj</button>
      {/if}
      {#if savedMessage}<p>{savedMessage}</p>{/if}
    </div>
  </div>
  <div class="keyboard">
    <PianoCanvas
      engine={null}
      range={keyRange([], true)}
      naming={settings.noteNaming}
      showNames={settings.showNoteNames}
      lookAheadSec={settings.lookAheadSec}
    />
  </div>
</div>

<style>
  .free {
    display: grid;
    grid-template-rows: auto 1fr;
    height: 100%;
  }

  .top {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    width: 100%;
    max-width: none;
    padding-bottom: 16px;
  }

  .recorder {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    align-content: start;
  }

  .rec {
    font-weight: 700;
    color: var(--accent);
  }

  /* The canvas sizes its bitmap from its own box, so without size containment it would keep this row from
     shrinking when the window gets shorter and the keys would end up below the fold. */
  .keyboard {
    contain: size;
    min-height: 240px;
  }
</style>
