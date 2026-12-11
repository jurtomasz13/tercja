<script lang="ts">
  import { onMount } from 'svelte';
  import { heldKeys, onKey } from '../../midi/keyInput';
  import { noteName } from '../../midi/noteNames';
  import { FreePlay } from '../../practice/freePlay.svelte';
  import { settings } from '../../settings/settings.svelte';
  import { keyRange } from '../keyboardLayout';
  import PianoCanvas from '../components/PianoCanvas.svelte';
  import RecordingPanel from '../components/RecordingPanel.svelte';

  const freePlay = new FreePlay();
  let held: number[] = $state([]);

  onMount(() => {
    const stop = onKey(() => (held = [...heldKeys.keys()].sort((a, b) => a - b)));
    return () => {
      stop();
      freePlay.dispose();
    };
  });
</script>

<div class="free">
  <div class="top page">
    <div>
      <p class="label">Wolna gra</p>
      <h2>Graj, co chcesz</h2>
      <p class="muted">Wciśnięte: {held.length ? held.map((pitch) => noteName(pitch, settings.noteNaming, true)).join(', ') : 'nic'}</p>
    </div>
    <RecordingPanel />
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

  /* The canvas sizes its bitmap from its own box, so without size containment it would keep this row from
     shrinking when the window gets shorter and the keys would end up below the fold. */
  .keyboard {
    contain: size;
    min-height: 240px;
  }
</style>
