<script lang="ts">
  import { onMount } from 'svelte';
  import type { SongSummary } from '../../library/sourceClient';
  import { addSong, type SongRecord } from '../../library/songs';
  import { listCatalogs, type SongCatalog } from '../../library/sources';
  import { AppError } from '../../shared/appError';
  import { attempt, reportError } from '../errors.svelte';
  import { formatClock, formatLicense } from '../format';

  interface Props {
    library: SongRecord[];
    onadded: () => void;
    onopensettings: () => void;
  }

  let { library, onadded, onopensettings }: Props = $props();

  interface CatalogResults {
    catalog: SongCatalog;
    items: SongSummary[];
    total: number;
    page: number;
    error: string | null;
  }

  let catalogs: SongCatalog[] = $state.raw([]);
  let query = $state('');
  let results: CatalogResults[] = $state([]);
  let searching = $state(false);
  let downloading: string | null = $state(null);

  onMount(() => {
    void attempt(async () => {
      catalogs = await listCatalogs();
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
    const answers = await Promise.allSettled(catalogs.map((catalog) => catalog.search(query.trim(), 1)));
    results = answers.map((answer, index) => ({
      catalog: catalogs[index]!,
      items: answer.status === 'fulfilled' ? answer.value.items : [],
      total: answer.status === 'fulfilled' ? answer.value.total : 0,
      page: 1,
      error: answer.status === 'rejected' ? errorText(answer.reason) : null,
    }));
    searching = false;
  }

  async function loadMore(entry: CatalogResults): Promise<void> {
    await attempt(async () => {
      const page = await entry.catalog.search(query.trim(), entry.page + 1);
      // Search results may shift between pages, so a song already listed can come again.
      const listed = new Set(entry.items.map((item) => item.id));
      entry.items = [...entry.items, ...page.items.filter((item) => !listed.has(item.id))];
      entry.page = page.page;
    });
  }

  function inLibrary(catalog: SongCatalog, item: SongSummary): boolean {
    return library.some(
      (song) => song.origin.kind === 'source' && song.origin.sourceUrl === catalog.url && song.origin.remoteId === item.id,
    );
  }

  async function download(catalog: SongCatalog, item: SongSummary): Promise<void> {
    downloading = `${catalog.url}|${item.id}`;
    await attempt(async () => {
      const midi = await catalog.download(item.id);
      await addSong({
        title: item.title,
        composer: item.composer,
        difficulty: item.difficulty,
        license: item.license,
        origin: { kind: 'source', sourceUrl: catalog.url, remoteId: item.id },
        midi,
      });
      onadded();
    });
    downloading = null;
  }
</script>

<section class="panel" aria-labelledby="search-title">
  <h3 id="search-title">Szukaj utworów w internecie</h3>
  <p class="muted">
    Wyszukiwarka przegląda pliki MIDI w Wikimedia Commons i w źródłach, które dodasz w ustawieniach. Tytuły są zwykle
    po angielsku, więc szukaj po nazwisku kompozytora albo angielskiej nazwie utworu, na przykład Chopin albo Minuet.
  </p>
  <form
      class="row"
      onsubmit={(event) => {
        event.preventDefault();
        void runSearch();
      }}
    >
      <input type="search" bind:value={query} placeholder="Kompozytor albo tytuł" aria-label="Czego szukasz" />
      <button class="primary" disabled={searching}>{searching ? 'Szukam...' : 'Szukaj'}</button>
    </form>
    {#each results as entry (entry.catalog.url)}
      <div class="source">
        <p class="label">{entry.catalog.name}</p>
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
              {#if inLibrary(entry.catalog, item)}
                <span class="have">Masz w bibliotece</span>
              {:else}
                <button disabled={downloading !== null} onclick={() => download(entry.catalog, item)}>
                  {downloading === `${entry.catalog.url}|${item.id}` ? 'Pobieram...' : 'Pobierz'}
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
  <div><button onclick={onopensettings}>Dodaj inne źródło</button></div>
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
