<script lang="ts">
  import { HANDS_LABELS, MODE_LABELS, SPEED_UP_MIN_ACCURACY, SPEED_UP_STEP, type HandsChoice, type PracticeMode } from '../../practice/engine';
  import type { Player, PlayerSetup } from '../../practice/player.svelte';
  import { settings, updatePracticePreferences, updateSettings, type PracticePreferences } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { formatPercent, formatSemitones } from '../format';
  import Choice from './Choice.svelte';

  let { player }: { player: Player } = $props();

  const MODE_HINTS: Record<PracticeMode, string> = {
    wait: 'Utwór stoi, dopóki nie zagrasz podświetlonych klawiszy',
    flow: 'Utwór leci w swoim tempie, a aplikacja liczy trafienia',
    listen: 'Aplikacja gra utwór sama, bez oceny',
  };
  const modes = (['wait', 'flow', 'listen'] as const).map((value) => ({ value, label: MODE_LABELS[value], hint: MODE_HINTS[value] }));
  const hands = (['both', 'right', 'left'] as const).map((value: HandsChoice) => ({ value, label: HANDS_LABELS[value] }));
  const sounds: Array<{ key: keyof PracticePreferences; label: string }> = [
    { key: 'accompaniment', label: 'Graj drugą rękę i akompaniament' },
    { key: 'guideSound', label: 'Podpowiadaj dźwiękiem moją partię' },
    { key: 'metronome', label: 'Metronom' },
    { key: 'countIn', label: 'Odliczanie przed startem' },
    {
      key: 'speedUp',
      label: `Przyspieszaj o ${formatPercent(SPEED_UP_STEP)} po pętli zagranej na ${formatPercent(SPEED_UP_MIN_ACCURACY)} i więcej`,
    },
  ];

  function change(patch: Partial<PlayerSetup>): void {
    player.reconfigure(patch);
    const { transpose: _transpose, handsSwapped: _handsSwapped, speed: _speed, ...preferences } = patch;
    if (Object.keys(preferences).length > 0) void attempt(() => updatePracticePreferences(preferences));
  }
</script>

<div class="settings">
  <Choice label="Tryb" options={modes} value={player.setup.mode} onchange={(mode) => change({ mode })} />
  <Choice label="Ćwiczę" options={hands} value={player.setup.hands} onchange={(value) => change({ hands: value })} />

  <fieldset>
    <legend class="label">Dźwięk</legend>
    {#each sounds as sound (sound.key)}
      <label class="check">
        <input
          type="checkbox"
          checked={player.setup[sound.key] as boolean}
          onchange={(event) => change({ [sound.key]: event.currentTarget.checked })}
        />
        {sound.label}
      </label>
    {/each}
  </fieldset>

  <fieldset>
    <legend class="label">Utwór</legend>
    <div class="row">
      <span>Transpozycja: {player.setup.transpose > 0 ? '+' : ''}{formatSemitones(player.setup.transpose)}</span>
      <button onclick={() => change({ transpose: Math.max(-12, player.setup.transpose - 1) })} aria-label="Niżej o pół tonu">−</button>
      <button onclick={() => change({ transpose: Math.min(12, player.setup.transpose + 1) })} aria-label="Wyżej o pół tonu">+</button>
    </div>
    <label class="check">
      <input type="checkbox" checked={player.setup.handsSwapped} onchange={(event) => change({ handsSwapped: event.currentTarget.checked })} />
      Zamień ręce (gdy aplikacja pomyliła lewą z prawą)
    </label>
  </fieldset>

  <fieldset>
    <legend class="label">Widok</legend>
    <label class="check">
      <input type="checkbox" checked={settings.showNoteNames} onchange={(event) => attempt(() => updateSettings({ showNoteNames: event.currentTarget.checked }))} />
      Nazwy nut na klawiszach
    </label>
    <label class="check">
      <input type="checkbox" checked={settings.fullKeyboard} onchange={(event) => attempt(() => updateSettings({ fullKeyboard: event.currentTarget.checked }))} />
      Cała klawiatura (88 klawiszy)
    </label>
    <label class="check">
      Widać {settings.lookAheadSec} s do przodu
      <input
        type="range"
        min="1.5"
        max="8"
        step="0.5"
        value={settings.lookAheadSec}
        onchange={(event) => attempt(() => updateSettings({ lookAheadSec: Number(event.currentTarget.value) }))}
      />
    </label>
  </fieldset>
</div>

<style>
  .settings {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 20px;
    padding: 16px;
    background: var(--surface);
    border-top: var(--rule-thin);
    max-height: 50dvh;
    overflow: auto;
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 4px;
  }

  legend {
    padding: 0;
    margin-bottom: 6px;
  }

  button {
    min-width: var(--touch);
  }
</style>
