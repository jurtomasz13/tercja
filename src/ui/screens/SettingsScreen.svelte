<script lang="ts">
  import { onMount } from 'svelte';
  import { audio, setVolume } from '../../audio/piano.svelte';
  import { exportBackup, importBackup } from '../../library/backup';
  import { addSource, listSources, removeSource, type SourceRecord } from '../../library/sources';
  import { connectMidi, midi } from '../../midi/midiAccess.svelte';
  import { onKey } from '../../midi/keyInput';
  import { NAMING_LABELS, noteName, type NoteNaming } from '../../midi/noteNames';
  import { settings, updateSettings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import Choice from '../components/Choice.svelte';
  import LatencyCalibration from '../components/LatencyCalibration.svelte';
  import ThemePicker from '../components/ThemePicker.svelte';

  let { ondataimported }: { ondataimported: () => void } = $props();

  let lastKey: string | null = $state(null);
  let sources: SourceRecord[] = $state.raw([]);
  let newSource = $state('');
  let addingSource = $state(false);

  onMount(() => {
    void attempt(async () => {
      sources = await listSources();
    });
    return onKey((event) => {
      if (event.type === 'on' && event.source === 'piano') lastKey = noteName(event.pitch, settings.noteNaming, true);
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
  const goals = [5, 10, 15, 20, 30, 45, 60].map((value) => ({ value, label: `${value} min` }));
</script>

<div class="page">
  <header>
    <p class="label">Ustawienia</p>
    <h2>Ustawienia</h2>
  </header>

  <section class="panel" id="piano">
    <h3>Pianino</h3>
    {#if midi.status === 'unsupported'}
      <p class="warn">
        Ta przeglądarka nie potrafi odczytać pianina. Otwórz aplikację w Google Chrome albo Microsoft Edge na
        komputerze, albo w Google Chrome na telefonie z Androidem.
      </p>
    {:else if midi.status === 'denied'}
      <p class="warn">
        Przeglądarka nie dała dostępu do urządzeń MIDI. Kliknij ikonę kłódki obok adresu strony, zezwól na "Urządzenia
        MIDI" i odśwież stronę.{midi.errorMessage ? ` Szczegóły: ${midi.errorMessage}` : ''}
      </p>
    {:else if midi.status !== 'ready'}
      <div><button class="primary" onclick={connectMidi}>Połącz z pianinem</button></div>
      <p class="muted">Przeglądarka zapyta o zgodę na dostęp do urządzeń MIDI. Wybierz "Zezwól".</p>
    {:else if midi.devices.length === 0}
      <p class="warn">Nie widzę pianina. Sprawdź kabel i czy pianino jest włączone. Lista odświeża się sama.</p>
    {:else}
      <p class="ok">Podłączone: {midi.devices.join(', ')}</p>
      <p>Naciśnij klawisz na pianinie, żeby sprawdzić połączenie. Ostatni klawisz: <strong>{lastKey ?? 'jeszcze żaden'}</strong></p>
    {/if}
    <details>
      <summary>Jak podłączyć pianino</summary>
      <ol>
        <li>Potrzebny jest kabel USB z wtykiem typu B (kwadratowym) do gniazda USB TO HOST z tyłu pianina.</li>
        <li>Komputer: drugi koniec kabla do zwykłego gniazda USB. Sterownik nie jest potrzebny.</li>
        <li>Telefon z Androidem: drugi koniec przez przejściówkę OTG (USB-C albo micro USB) do telefonu.</li>
        <li>Włącz pianino, potem otwórz tę aplikację w Chrome i kliknij "Połącz z pianinem".</li>
        <li>Nadal nic? Kabel może służyć tylko do ładowania. Spróbuj innego kabla i zamknij inne programy do pianina.</li>
      </ol>
    </details>
  </section>

  <section class="panel">
    <h3>Wygląd</h3>
    <ThemePicker />
  </section>

  <section class="panel">
    <h3>Opóźnienie</h3>
    <p class="muted">
      Jeśli aplikacja liczy dobrze zagrane nuty jako "za późno", zmierz opóźnienie. Wartość jest odejmowana od czasu
      każdego klawisza z pianina.
    </p>
    <LatencyCalibration />
    <label class="check">
      Ręcznie: {settings.latencyMs} ms
      <input type="range" min="0" max="300" step="5" value={settings.latencyMs} onchange={(event) => attempt(() => updateSettings({ latencyMs: Number(event.currentTarget.value) }))} />
    </label>
  </section>

  <section class="panel">
    <h3>Nuty i dźwięk</h3>
    <Choice label="Nazwy nut" options={namings} value={settings.noteNaming} onchange={(noteNaming) => attempt(() => updateSettings({ noteNaming }))} />
    <label class="check">
      <input type="checkbox" checked={settings.showNoteNames} onchange={(event) => attempt(() => updateSettings({ showNoteNames: event.currentTarget.checked }))} />
      Pokazuj nazwy nut na klawiszach i spadających nutach
    </label>
    <label class="check">
      <input type="checkbox" checked={settings.keySound} onchange={(event) => attempt(() => updateSettings({ keySound: event.currentTarget.checked }))} />
      Graj dźwiękiem aplikacji, gdy naciskam klawisze pianina (gdy pianino jest ściszone albo gram na słuchawkach w telefonie)
    </label>
    <label class="check">
      Głośność aplikacji: {Math.round(settings.volume * 100)}%
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={settings.volume}
        onchange={(event) => {
          const volume = Number(event.currentTarget.value);
          setVolume(volume);
          void attempt(() => updateSettings({ volume }));
        }}
      />
    </label>
    {#if audio.started && !audio.ready}
      <p class="muted">Pobieram dźwięk fortepianu: {audio.loaded} z {audio.total} próbek.</p>
    {/if}
  </section>

  <section class="panel">
    <h3>Cel dzienny</h3>
    <Choice label="Chcę ćwiczyć dziennie" options={goals} value={settings.dailyGoalMin} onchange={(dailyGoalMin) => attempt(() => updateSettings({ dailyGoalMin }))} />
  </section>

  <section class="panel">
    <h3>Źródła utworów</h3>
    <p class="muted">
      Źródło to serwer, z którego wyszukiwarka pobiera pliki MIDI. Każdy może zrobić własne według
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
</div>

<style>
  .warn {
    border-left: 6px solid var(--accent);
    padding-left: 10px;
    font-weight: 600;
  }

  .ok {
    border-left: 6px solid var(--ok);
    padding-left: 10px;
    font-weight: 600;
  }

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

  ol {
    margin: 8px 0 0;
    padding-left: 20px;
    display: grid;
    gap: 4px;
  }

  summary {
    cursor: pointer;
    font-weight: 600;
    min-height: var(--touch);
    display: flex;
    align-items: center;
  }
</style>
