<script lang="ts">
  import { onMount } from 'svelte';
  import { downloadSongMidi, searchSource, type SongSummary } from '../../library/sourceClient';
  import { addSong, type SongRecord } from '../../library/songs';
  import { listSources, type SourceRecord } from '../../library/sources';
  import { AppError } from '../../shared/appError';
  import { attempt, reportError } from '../errors.svelte';
  import { formatClock, formatLicense } from '../format';

  interface Props {
    library: SongRecord[];
    onadded: () => void;
    onopensettings: () => void;
  }

  let { library, onadded, onopensettings }: Props = $props();

  interface SourceResults {
    source: SourceRecord;
    items: SongSummary[];
    total: number;
    page: number;
    error: string | null;
  }

  let sources: SourceRecord[] = $state.raw([]);
  let query = $state('');
  let results: SourceResults[] = $state([]);
  let searching = $state(false);
  let downloading: string | null = $state(null);

  onMount(() => {
    void attempt(async () => {
      sources = await listSources();
    });
  });

  /** Each source shows its own failure under its name; an unexpected one also goes to the error bar. */
  function errorText(error: unknown): string {
    if (error instanceof AppError) return error.message;
    reportError(error);
    return 'Nie udało się przeszukać tego źródła.';
  }

  async function runSearch(): Promise<void> {
    searching = true;
    const answers = await Promise.allSettled(sources.map((source) => searchSource(source.url, query.trim())));
    results = answers.map((answer, index) => ({
      source: sources[index]!,
      items: answer.status === 'fulfilled' ? answer.value.items : [],
      total: answer.status === 'fulfilled' ? answer.value.total : 0,
      page: 1,
      error: answer.status === 'rejected' ? errorText(answer.reason) : null,
    }));
    searching = false;
  }

  async function loadMore(entry: SourceResults): Promise<void> {
    await attempt(async () => {
      const page = await searchSource(entry.source.url, query.trim(), entry.page + 1);
      entry.items = [...entry.items, ...page.items];
      entry.page = page.page;
    });
  }

  function inLibrary(source: SourceRecord, item: SongSummary): boolean {
    return library.some(
      (song) => song.origin.kind === 'source' && song.origin.sourceUrl === source.url && song.origin.remoteId === item.id,
    );
  }

  async function download(source: SourceRecord, item: SongSummary): Promise<void> {
    downloading = `${source.url}|${item.id}`;
    await attempt(async () => {
      const midi = await downloadSongMidi(source.url, item.id);
      await addSong({
        title: item.title,
        composer: item.composer,
        difficulty: item.difficulty,
        license: item.license,
        origin: { kind: 'source', sourceUrl: source.url, remoteId: item.id },
        midi,
      });
      onadded();
    });
    downloading = null;
  }
</script>

<section class="panel" aria-labelledby="search-title">
  <h3 id="search-title">Szukaj utworów w źródłach</h3>
  {#if sources.length === 0}
    <p>
      Nie masz jeszcze żadnego źródła utworów. Źródło to strona, z której aplikacja pobiera pliki MIDI. Adres źródła
      dostaniesz od osoby, która je prowadzi.
    </p>
    <div><button onclick={onopensettings}>Dodaj źródło w ustawieniach</button></div>
  {:else}
    <form
      class="row"
      onsubmit={(event) => {
        event.preventDefault();
        void runSearch();
      }}
    >
      <input type="search" bind:value={query} placeholder="Tytuł albo kompozytor" aria-label="Czego szukasz" />
      <button class="primary" disabled={searching}>{searching ? 'Szukam...' : 'Szukaj'}</button>
    </form>
    {#each results as entry (entry.source.url)}
      <div class="source">
        <p class="label">{entry.source.name}</p>
        {#if entry.error}
          <p class="error">{entry.error}</p>
        {:else if entry.items.length === 0}
          <p class="muted">Nic nie znaleziono.</p>
        {/if}
        <ul>
          {#each entry.items as item (item.id)}
            <li>
              <div>
                <strong>{item.title}</strong>
                <span class="muted">
                  {[item.composer, item.difficulty ? `poziom ${item.difficulty}` : null, item.durationSec ? formatClock(item.durationSec) : null, formatLicense(item.license)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              {#if inLibrary(entry.source, item)}
                <span class="have">Masz w bibliotece</span>
              {:else}
                <button disabled={downloading !== null} onclick={() => download(entry.source, item)}>
                  {downloading === `${entry.source.url}|${item.id}` ? 'Pobieram...' : 'Pobierz'}
                </button>
              {/if}
            </li>
          {/each}
        </ul>
        {#if entry.items.length < entry.total}
          <button onclick={() => loadMore(entry)}>Pokaż więcej ({entry.total - entry.items.length})</button>
        {/if}
      </div>
    {/each}
  {/if}
</section>

<style>
  form input {
    flex: 1;
    min-width: 200px;
  }

  .source {
    display: grid;
    gap: 8px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: var(--rule-thin);
  }

  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
    border-bottom: var(--rule-thin);
  }

  li div {
    display: grid;
  }

  .error {
    color: var(--miss);
    font-weight: 600;
  }

  .have {
    font-size: var(--small);
    color: var(--ok);
    font-weight: 700;
  }
</style>
