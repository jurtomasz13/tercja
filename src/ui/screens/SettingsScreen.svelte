<script module lang="ts">
  export type SettingsSection = 'piano' | 'sound' | 'look' | 'practice' | 'songs' | 'data';
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { audio, setVolume } from '../../audio/piano.svelte';
  import { exportBackup, importBackup } from '../../library/backup';
  import { addSource, listSources, removeSource, type SourceRecord } from '../../library/sources';
  import { NAMING_LABELS, type NoteNaming } from '../../midi/noteNames';
  import { settings, updateSettings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import { formatDays, formatPercent } from '../format';
  import Choice from '../components/Choice.svelte';
  import LatencyCalibration from '../components/LatencyCalibration.svelte';
  import NoteNamesToggle from '../components/NoteNamesToggle.svelte';
  import PianoConnection from '../components/PianoConnection.svelte';
  import PracticeSettings from '../components/PracticeSettings.svelte';
  import Stepper from '../components/Stepper.svelte';
  import Toggle from '../components/Toggle.svelte';
  import ThemePicker from '../components/ThemePicker.svelte';

  interface Props {
    section: SettingsSection;
    onsection: (section: SettingsSection) => void;
    ondataimported: () => void;
  }

  let { section, onsection, ondataimported }: Props = $props();

  const sections: Array<{ value: SettingsSection; label: string }> = [
    { value: 'piano', label: 'Pianino' },
    { value: 'sound', label: 'Dźwięk i nuty' },
    { value: 'look', label: 'Wygląd' },
    { value: 'practice', label: 'Ćwiczenie' },
    { value: 'songs', label: 'Źródła utworów' },
    { value: 'data', label: 'Kopia i informacje' },
  ];

  let sources: SourceRecord[] = $state.raw([]);
  let newSource = $state('');
  let addingSource = $state(false);

  onMount(() => {
    void attempt(async () => {
      sources = await listSources();
    });
  });

  async function saveSource(): Promise<void> {
    addingSource = true;
    await attempt(async () => {
      await addSource(newSource);
      newSource = '';
      sources = await listSources();
    });
    addingSource = false;
  }

  async function downloadBackup(): Promise<void> {
    await attempt(async () => {
      const url = URL.createObjectURL(await exportBackup());
      const link = document.createElement('a');
      link.href = url;
      link.download = `tercja-kopia-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  async function restoreBackup(files: FileList | null): Promise<void> {
    const file = files?.[0];
    if (!file || !confirm('Wczytanie kopii zastąpi wszystkie utwory, historię i ustawienia na tym urządzeniu. Wczytać?')) return;
    await attempt(async () => {
      await importBackup(file);
      sources = await listSources();
      ondataimported();
    });
  }

  const namings = (Object.keys(NAMING_LABELS) as NoteNaming[]).map((value) => ({ value, label: NAMING_LABELS[value] }));
  const goals = [2, 3, 4, 5, 6, 7].map((value) => ({ value, label: formatDays(value) }));
</script>

<div class="page">
  <header>
    <p class="label">Ustawienia</p>
    <h2>Ustawienia</h2>
  </header>

  <Choice label="Temat" options={sections} value={section} onchange={onsection} />

  {#if section === 'piano'}
    <section class="panel">
      <h3>Pianino</h3>
      <PianoConnection />
    </section>

    <section class="panel">
      <h3>Opóźnienie</h3>
      <p class="muted">
        Jeśli aplikacja liczy dobrze zagrane nuty jako "za późno", zmierz opóźnienie. Wartość jest odejmowana od czasu
        każdego klawisza z pianina.
      </p>
      <LatencyCalibration />
      <Stepper
        label="Opóźnienie"
        description="Ustaw ręcznie, jeśli pomiar nie wychodzi."
        value={settings.latencyMs}
        min={0}
        max={300}
        step={5}
        format={(value) => `${value} ms`}
        onchange={(latencyMs) => attempt(() => updateSettings({ latencyMs }))}
      />
    </section>
  {:else if section === 'sound'}
    <section class="panel">
      <h3>Nuty i dźwięk</h3>
      <Choice label="Nazwy nut" options={namings} value={settings.noteNaming} onchange={(noteNaming) => attempt(() => updateSettings({ noteNaming }))} />
      <div>
        <NoteNamesToggle />
        <Toggle
          label="Dźwięk klawiszy z aplikacji"
          description="Aplikacja gra to, co naciskasz na pianinie. Przydaje się, gdy pianino jest ściszone albo grasz na słuchawkach w telefonie."
          checked={settings.keySound}
          onchange={(keySound) => attempt(() => updateSettings({ keySound }))}
        />
        <Stepper
          label="Głośność aplikacji"
          description="Dźwięk utworu, akompaniamentu i metronomu."
          value={settings.volume}
          min={0}
          max={1}
          step={0.05}
          format={formatPercent}
          onchange={(volume) => {
            setVolume(volume);
            void attempt(() => updateSettings({ volume }));
          }}
        />
      </div>
      {#if audio.started && !audio.ready}
        <p class="muted">Pobieram dźwięk fortepianu: {audio.loaded} z {audio.total} próbek.</p>
      {/if}
    </section>
  {:else if section === 'look'}
    <section class="panel">
      <h3>Wygląd</h3>
      <ThemePicker />
    </section>
  {:else if section === 'practice'}
    <section class="panel">
      <h3>Jak zaczyna się każdy utwór</h3>
      <p class="muted">
        Tryb, ręce, dźwięk i widok dla każdego otwieranego utworu. W odtwarzaczu zmienisz je pod przyciskiem "Ustawienia
        ćwiczenia", a ta zmiana też zostaje zapamiętana. Transpozycję i zamianę rąk ustawia się przy konkretnym utworze.
      </p>
      <PracticeSettings />
    </section>
    <section class="panel">
      <h3>Cel tygodniowy</h3>
      <Choice label="Chcę ćwiczyć w tygodniu" options={goals} value={settings.weeklyGoalDays} onchange={(weeklyGoalDays) => attempt(() => updateSettings({ weeklyGoalDays }))} />
      <p class="muted">Liczy się każdy dzień, w którym zagrałeś choć chwilę. Dzień przerwy nie psuje serii, bo seria liczy całe tygodnie.</p>
    </section>
  {:else if section === 'songs'}
    <section class="panel">
      <h3>Źródła utworów</h3>
      <p class="muted">
        Źródło to serwer, z którego wyszukiwarka pobiera pliki MIDI. Wikimedia Commons przeszukuje zawsze, tutaj
        dodasz kolejne źródła. Każdy może zrobić własne według
        <a href="./api/song-source-api.md" target="_blank" rel="noopener">opisu API</a>.
      </p>
      {#if sources.length > 0}
        <ul>
          {#each sources as source (source.url)}
            <li>
              <span><strong>{source.name}</strong><br /><span class="muted">{source.url}</span></span>
              <button onclick={() => attempt(async () => {
                await removeSource(source.url);
                sources = await listSources();
              })}>Usuń</button>
            </li>
          {/each}
        </ul>
      {/if}
      <form
        class="row"
        onsubmit={(event) => {
          event.preventDefault();
          void saveSource();
        }}
      >
        <input type="url" bind:value={newSource} placeholder="https://..." aria-label="Adres źródła" required />
        <button class="primary" disabled={addingSource}>{addingSource ? 'Sprawdzam...' : 'Dodaj źródło'}</button>
      </form>
    </section>
  {:else if section === 'data'}
    <section class="panel">
      <h3>Kopia zapasowa</h3>
      <p class="muted">
        Wszystko jest zapisane tylko na tym urządzeniu. Kopia to jeden plik z utworami, historią i ustawieniami. Wczytaj
        go na innym urządzeniu, żeby przenieść postępy.
      </p>
      <div class="row">
        <button onclick={downloadBackup}>Zapisz kopię do pliku</button>
        <label class="button">
          Wczytaj kopię z pliku
          <input class="visually-hidden" type="file" accept=".json,application/json" onchange={(event) => restoreBackup(event.currentTarget.files)} />
        </label>
      </div>
    </section>

    <section class="panel">
      <h3>O aplikacji</h3>
      <p class="muted">
        Tercja 0.1. Dźwięk fortepianu: próbki Splendid Grand Piano (domena publiczna). Utwory wbudowane są w domenie
        publicznej. Opis dla programistów i agentów AI: <a href="./llms.txt" target="_blank" rel="noopener">llms.txt</a>.
      </p>
    </section>
  {/if}
</div>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: center;
    padding: 8px 0;
    border-bottom: var(--rule-thin);
  }

  form input {
    flex: 1;
    min-width: 220px;
  }
</style>
