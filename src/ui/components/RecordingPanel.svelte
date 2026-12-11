<script lang="ts">
  import { onMount } from 'svelte';
  import { clearDraft, loadDraft, saveDraft } from '../../library/drafts';
  import { addSong } from '../../library/songs';
  import { Recorder } from '../../practice/recorder.svelte';
  import { settings, updateSettings, type RecordingPreferences } from '../../settings/settings.svelte';
  import { addPass, alignedNotes, arrange, barSec, recordingToMidi, type Grid, type PassHands, type Recording } from '../../song/recording';
  import type { Hand } from '../../song/song';
  import { attempt } from '../errors.svelte';
  import { formatNotes } from '../format';
  import Choice from './Choice.svelte';
  import Stepper from './Stepper.svelte';
  import Toggle from './Toggle.svelte';

  const recorder = new Recorder();
  /** The piece being made: kept between passes and in the drafts store until it is saved or thrown away. */
  let recording: Recording | null = $state(null);
  let setupOpen = $state(false);
  /** The hand recorded in the pass running now. */
  let passHands: PassHands = $state('both');
  let message: string | null = $state(null);

  const METRES: Array<{ value: string; label: string; signature: [number, number] }> = [
    { value: '2/4', label: '2/4', signature: [2, 4] },
    { value: '3/4', label: '3/4', signature: [3, 4] },
    { value: '4/4', label: '4/4', signature: [4, 4] },
    { value: '6/8', label: '6/8', signature: [6, 8] },
  ];
  const HANDS: Array<{ value: PassHands; label: string; description: string }> = [
    { value: 'both', label: 'Obie', description: 'Nuty od środkowego C w górę trafią do prawej ręki, niższe do lewej.' },
    { value: 'right', label: 'Prawa', description: 'Lewą rękę dograsz potem, słysząc nagraną prawą.' },
    { value: 'left', label: 'Lewa', description: 'Prawą rękę dograsz potem, słysząc nagraną lewą.' },
  ];
  const GRIDS: Array<{ value: Grid; label: string; description: string }> = [
    { value: 0, label: 'Brak', description: 'Nuty zostają dokładnie tam, gdzie je zagrałeś.' },
    { value: 1, label: '1/4', description: 'Każda nuta przesuwa się na najbliższą ćwierćnutę. Dla bardzo prostych melodii.' },
    { value: 2, label: '1/8', description: 'Każda nuta przesuwa się na najbliższą ósemkę. Pasuje do większości prostych utworów.' },
    { value: 4, label: '1/16', description: 'Każda nuta przesuwa się na najbliższą szesnastkę. Dokładniej, ale przy nierównej grze rytm może wyjść poszarpany.' },
  ];
  const PASS_BUTTONS: Array<{ hand: Hand; again: string; add: string }> = [
    { hand: 'right', again: 'Nagraj prawą rękę od nowa', add: 'Dograj prawą rękę' },
    { hand: 'left', again: 'Nagraj lewą rękę od nowa', add: 'Dograj lewą rękę' },
  ];

  const metre = $derived(settings.recording.timeSignature.join('/'));
  const arranged = $derived(recording ? arrange(recording) : null);
  const handCount = (hand: Hand) => arranged?.notes.filter((note) => note.hand === hand).length ?? 0;
  const barCount = $derived.by(() => {
    if (!recording || !arranged || arranged.notes.length === 0) return 0;
    const end = Math.max(...arranged.notes.map((note) => note.start + note.duration));
    return Math.ceil(end / barSec(recording) - 1e-6);
  });
  const facts = $derived.by(() => {
    const current = recording;
    if (!current) return '';
    return [
      `prawa ręka: ${formatNotes(handCount('right'))}`,
      `lewa ręka: ${formatNotes(handCount('left'))}`,
      `taktów: ${barCount}`,
      `tempo ${current.bpm}`,
      `metrum ${current.timeSignature.join('/')}`,
      current.metronome ? null : 'bez metronomu',
    ]
      .filter(Boolean)
      .join(' · ');
  });

  onMount(() => {
    void attempt(async () => {
      const draft = await loadDraft();
      // A recording started while the draft was loading wins over the draft.
      if (draft && recording === null && recorder.phase === 'idle') {
        recording = draft;
        message = 'Wróciło nagranie, którego nie zapisałeś w bibliotece.';
      }
    });
    const onHidden = () => {
      if (document.visibilityState === 'hidden' && recorder.phase !== 'idle') finishPass();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      if (recorder.phase !== 'idle') finishPass();
    };
  });

  function setPreference(patch: Partial<RecordingPreferences>): void {
    void attempt(() => updateSettings({ recording: { ...settings.recording, ...patch } }));
  }

  function keep(next: Recording | null): void {
    recording = next;
    void attempt(() => (next ? saveDraft($state.snapshot(next) as Recording) : clearDraft()));
  }

  function startFirstPass(): void {
    const { bpm, timeSignature, metronome, hands } = settings.recording;
    setupOpen = false;
    message = null;
    passHands = hands;
    recording = {
      title: `Nagranie ${new Date().toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })}`,
      bpm,
      timeSignature,
      metronome,
      grid: metronome ? settings.recording.grid : 0,
      notes: [],
      pedal: [],
    };
    recorder.start({ bpm, timeSignature, metronome }, []);
  }

  /** Records one hand again over the other, which plays in the background. */
  function startPass(hand: Hand): void {
    if (!recording) return;
    message = null;
    passHands = hand;
    const background = alignedNotes(recording).filter((note) => note.hand !== hand);
    recorder.start(recording, background);
  }

  function finishPass(): void {
    const pass = recorder.stop();
    if (!recording) return;
    if (pass.notes.length === 0 && recording.notes.length === 0) {
      keep(null);
      message = 'Nic nie zostało nagrane, bo nie padł żaden dźwięk.';
      return;
    }
    if (pass.notes.length === 0) {
      message = 'W tym przejściu nie padł żaden dźwięk, więc nagranie zostało bez zmian.';
      return;
    }
    keep(addPass(recording, passHands, pass.notes, pass.pedal));
  }

  function setGrid(grid: Grid): void {
    if (!recording) return;
    keep({ ...recording, grid });
    setPreference({ grid });
  }

  async function save(): Promise<void> {
    if (!recording) return;
    const title = recording.title.trim() || 'Nagranie';
    const original = { ...($state.snapshot(recording) as Recording), title };
    await attempt(async () => {
      await addSong({ title, origin: { kind: 'recording', original }, midi: recordingToMidi(original) });
      keep(null);
      message = `Zapisano "${title}" w bibliotece, w "Moje nagrania".`;
    });
  }

  function discard(): void {
    if (!confirm('Wyrzucić to nagranie? Nie da się go potem odzyskać.')) return;
    keep(null);
  }
</script>

<div class="recorder">
  {#if recorder.phase === 'countIn'}
    <span class="rec">Odliczanie...</span>
    <button class="primary" onclick={finishPass}>Zatrzymaj</button>
  {:else if recorder.phase === 'recording'}
    <span class="rec">Nagrywam: takt {recorder.bar}, {formatNotes(recorder.notesPlayed)}</span>
    <button class="primary" onclick={finishPass}>Zatrzymaj nagrywanie</button>
  {:else if recording && recording.notes.length > 0}
    <div class="panel review">
      <input type="text" bind:value={recording.title} onchange={() => keep(recording)} aria-label="Tytuł utworu" />
      <p class="muted">{facts}</p>
      {#if recording.metronome}
        <Choice label="Wyrównanie do siatki" options={GRIDS} value={recording.grid} onchange={setGrid} />
      {/if}
      <div class="row">
        {#each PASS_BUTTONS as pass (pass.hand)}
          <button onclick={() => startPass(pass.hand)}>{handCount(pass.hand) > 0 ? pass.again : pass.add}</button>
        {/each}
      </div>
      <div class="row">
        <button class="primary" onclick={save}>Zapisz w bibliotece</button>
        <button onclick={discard}>Wyrzuć</button>
      </div>
    </div>
  {:else if setupOpen}
    <div class="panel setup">
      <Stepper
        label="Tempo"
        description="Uderzenia metronomu na minutę (ćwierćnuty)."
        value={settings.recording.bpm}
        min={40}
        max={200}
        step={1}
        format={(bpm) => String(bpm)}
        onchange={(bpm) => setPreference({ bpm })}
      />
      <Choice
        label="Metrum"
        options={METRES}
        value={metre}
        onchange={(value) => setPreference({ timeSignature: METRES.find((option) => option.value === value)!.signature })}
      />
      <Toggle
        label="Metronom i odliczanie"
        description={settings.recording.metronome
          ? 'Przed nagraniem jeden takt odliczania, potem metronom. Nuty dadzą się wyrównać do taktów.'
          : 'Nagrywanie rusza z pierwszym klawiszem. Takty będą tylko umowne i bez wyrównania.'}
        checked={settings.recording.metronome}
        onchange={(metronome) => setPreference({ metronome })}
      />
      <Choice label="Ręka" options={HANDS} value={settings.recording.hands} onchange={(hands) => setPreference({ hands })} />
      <div class="row">
        <button class="primary" onclick={startFirstPass}>Zacznij nagrywać</button>
        <button onclick={() => (setupOpen = false)}>Anuluj</button>
      </div>
    </div>
  {:else}
    <button class="primary" onclick={() => (setupOpen = true)}>Nagrywaj</button>
  {/if}
  {#if message}<p>{message}</p>{/if}
</div>

<style>
  .recorder {
    display: grid;
    gap: 8px;
    justify-items: start;
    align-content: start;
  }

  .panel {
    display: grid;
    gap: 12px;
    width: min(100%, 560px);
  }

  .rec {
    font-weight: 700;
    color: var(--accent);
  }

  .review input {
    width: 100%;
  }
</style>
