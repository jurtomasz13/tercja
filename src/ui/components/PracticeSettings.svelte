<script lang="ts">
  import { HANDS_LABELS, MODE_LABELS, SPEED_UP_LIMIT, SPEED_UP_MIN_SCORE, SPEED_UP_PASSES, SPEED_UP_STEP, type HandsChoice, type PracticeMode } from '../../practice/engine';
  import type { Player, PlayerSetup } from '../../practice/player.svelte';
  import { settings, updatePracticePreferences, updateSettings, type PracticePreferences } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { formatPercent, formatSemitones } from '../format';
  import Choice from './Choice.svelte';
  import NoteNamesToggle from './NoteNamesToggle.svelte';
  import Stepper from './Stepper.svelte';
  import Toggle from './Toggle.svelte';

  /** Without a player (no song open) the choices are the defaults every song starts with. */
  let { player }: { player?: Player } = $props();

  const setup = $derived(player?.setup ?? settings.practice);

  const MODE_DESCRIPTIONS: Record<PracticeMode, string> = {
    wait: 'Utwór stoi, dopóki nie zagrasz podświetlonych klawiszy. Dobre na początek nauki. Rytm nie jest tu oceniany.',
    flow: 'Utwór leci w swoim tempie, a aplikacja ocenia nuty i rytm: im bliżej czasu nuty, tym więcej punktów.',
    listen: 'Aplikacja gra utwór sama, bez oceny. Posłuchaj, jak ma brzmieć.',
  };
  const HANDS_DESCRIPTIONS: Record<HandsChoice, string> = {
    both: 'Grasz całość obiema rękami.',
    right: 'Grasz pomarańczowe nuty. Niebieskie może zagrać aplikacja.',
    left: 'Grasz niebieskie nuty. Pomarańczowe może zagrać aplikacja.',
  };
  const modes = (['wait', 'flow', 'listen'] as const).map((value) => ({ value, label: MODE_LABELS[value], description: MODE_DESCRIPTIONS[value] }));
  const hands = (['both', 'right', 'left'] as const).map((value) => ({ value, label: HANDS_LABELS[value], description: HANDS_DESCRIPTIONS[value] }));
  type SoundKey = Exclude<keyof PracticePreferences, 'mode' | 'hands'>;
  const sounds: Array<{ key: SoundKey; label: string; description: string }> = [
    {
      key: 'accompaniment',
      label: 'Druga ręka i akompaniament',
      description: 'Gdy ćwiczysz jedną rękę, aplikacja gra resztę utworu.',
    },
    {
      key: 'guideSound',
      label: 'Podpowiedź dźwiękiem',
      description: 'Aplikacja gra też Twoją partię, żebyś słyszał, jak ma brzmieć.',
    },
    { key: 'metronome', label: 'Metronom', description: 'Stuka równo na każdą miarę, żeby łatwiej trzymać tempo.' },
    { key: 'countIn', label: 'Odliczanie', description: 'Przed startem jeden takt stuknięć, żebyś złapał tempo.' },
    {
      key: 'speedUp',
      label: 'Przyspieszanie w pętli',
      description: `Po ${SPEED_UP_PASSES} przejściach pętli z rzędu z wynikiem co najmniej ${formatPercent(SPEED_UP_MIN_SCORE)} tempo rośnie o ${formatPercent(SPEED_UP_STEP)}, aż do ${formatPercent(SPEED_UP_LIMIT)}.`,
    },
  ];

  function change(patch: Partial<PlayerSetup>): void {
    player?.reconfigure(patch);
    const { transpose: _transpose, handsSwapped: _handsSwapped, speed: _speed, ...preferences } = patch;
    if (Object.keys(preferences).length > 0) void attempt(() => updatePracticePreferences(preferences));
  }
</script>

<div class="settings">
  <Choice label="Tryb" options={modes} value={setup.mode} onchange={(mode) => change({ mode })} />
  <Choice label="Ćwiczę" options={hands} value={setup.hands} onchange={(value) => change({ hands: value })} />

  <fieldset>
    <legend class="label">Dźwięk</legend>
    {#each sounds as sound (sound.key)}
      <Toggle
        label={sound.label}
        description={sound.description}
        checked={setup[sound.key]}
        onchange={(checked) => change({ [sound.key]: checked })}
      />
    {/each}
  </fieldset>

  {#if player}
    <fieldset>
      <legend class="label">Utwór</legend>
      <Stepper
        label="Transpozycja"
        description="Przesuwa cały utwór wyżej albo niżej."
        value={player.setup.transpose}
        min={-12}
        max={12}
        step={1}
        format={(value) => (value === 0 ? 'bez zmian' : `${value > 0 ? '+' : '−'}${formatSemitones(Math.abs(value))}`)}
        onchange={(transpose) => change({ transpose })}
      />
      <Toggle
        label="Zamień ręce"
        description="Gdy w tym utworze aplikacja pomyliła lewą rękę z prawą."
        checked={player.setup.handsSwapped}
        onchange={(handsSwapped) => change({ handsSwapped })}
      />
    </fieldset>
  {/if}

  <fieldset>
    <legend class="label">Widok</legend>
    <NoteNamesToggle />
    <Toggle
      label="Cała klawiatura"
      description="Wszystkie 88 klawiszy. Wyłączone: oktawy, których używa utwór, co najmniej dwie."
      checked={settings.fullKeyboard}
      onchange={(fullKeyboard) => attempt(() => updateSettings({ fullKeyboard }))}
    />
    <Stepper
      label="Widok do przodu"
      description="Ile sekund utworu widać nad klawiaturą."
      value={settings.lookAheadSec}
      min={1.5}
      max={8}
      step={0.5}
      format={(value) => `${value.toLocaleString('pl-PL')} s`}
      onchange={(lookAheadSec) => attempt(() => updateSettings({ lookAheadSec }))}
    />
  </fieldset>
</div>

<style>
  .settings {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 20px;
    padding: 16px;
    background: var(--surface);
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    align-content: start;
    min-width: 0;
  }

  legend {
    padding: 0;
    margin-bottom: 6px;
  }
</style>
