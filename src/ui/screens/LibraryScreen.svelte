<script lang="ts">
  import { onMount } from 'svelte';
  import { deleteSong, importMidiFile, listSongs, setFavorite, type SongRecord } from '../../library/songs';
  import { MEDAL_LABELS, medalFor } from '../../practice/score';
  import { listSessions } from '../../progress/sessions';
  import { songProgress, type SongProgress } from '../../progress/stats';
  import { downloadFile } from '../download';
  import { attempt } from '../errors.svelte';
  import { formatClock, formatPercent } from '../format';
  import Choice from '../components/Choice.svelte';
  import SourceSearch from '../components/SourceSearch.svelte';

  interface Props {
    onplay: (songId: string) => void;
    onopensettings: () => void;
  }

  let { onplay, onopensettings }: Props = $props();

  type Filter = 'all' | 'favorites' | 'recordings';
  type Sort = 'recent' | 'title' | 'difficulty';

  let songs: SongRecord[] = $state.raw([]);
  let progress = $state.raw(new Map<string, SongProgress>());
  let filter: Filter = $state('all');
  let sort: Sort = $state('recent');
  let query = $state('');
  let showSearch = $state(false);
  let loaded = $state(false);

  async function refresh(): Promise<void> {
    const [records, sessions] = await Promise.all([listSongs(), listSessions()]);
    songs = records;
    progress = songProgress(sessions);
    loaded = true;
  }

  onMount(() => void attempt(refresh));

  const searchable = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/gi, 'l').toLowerCase();

  const visible = $derived.by(() => {
    const words = searchable(query).split(/\s+/).filter(Boolean);
    const matches = songs.filter((song) => {
      if (filter === 'favorites' && !song.favorite) return false;
      if (filter === 'recordings' && song.origin.kind !== 'recording') return false;
      const text = searchable(`${song.title} ${song.composer ?? ''}`);
      return words.every((word) => text.includes(word));
    });
    const lastPlayed = (song: SongRecord) => progress.get(song.id)?.lastPlayedAt ?? 0;
    const byDifficulty = (a: SongRecord, b: SongRecord) =>
      (a.difficulty ?? 6) - (b.difficulty ?? 6) || a.title.localeCompare(b.title, 'pl');
    return matches.sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title, 'pl');
      if (sort === 'difficulty') return byDifficulty(a, b);
      // Songs never played come after the played ones, easiest first.
      return lastPlayed(b) - lastPlayed(a) || byDifficulty(a, b);
    });
  });

  async function importFiles(files: FileList | null): Promise<void> {
    for (const file of files ?? []) await attempt(async () => void (await importMidiFile(file)));
    await attempt(refresh);
  }

  function downloadMidi(song: SongRecord): void {
    // Characters that Windows and phones do not allow in file names.
    const name = song.title.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'utwor';
    downloadFile(new Blob([song.midi], { type: 'audio/midi' }), `${name}.mid`);
  }

  async function remove(song: SongRecord): Promise<void> {
    if (!confirm(`Usunąć "${song.title}" z biblioteki? Historia grania zostanie.`)) return;
    await attempt(async () => {
      await deleteSong(song.id);
      await refresh();
    });
  }
</script>

<div class="page">
  <header class="head">
    <div>
      <p class="label">Biblioteka</p>
      <h2>Utwory</h2>
    </div>
    <div class="add button-grid">
      <label class="button">
        Dodaj plik MIDI
        <input class="visually-hidden" type="file" accept=".mid,.midi,audio/midi" multiple onchange={(event) => importFiles(event.currentTarget.files)} />
      </label>
      <button class:primary={!showSearch} onclick={() => (showSearch = !showSearch)}>
        {showSearch ? 'Ukryj wyszukiwarkę' : 'Szukaj nowych utworów'}
      </button>
    </div>
  </header>

  {#if showSearch}
    <SourceSearch library={songs} onadded={() => attempt(refresh)} {onopensettings} />
  {/if}

  {#if loaded && progress.size === 0}
    <div class="panel tip">
      <h3>Pierwszy raz?</h3>
      <p>
        Połącz pianino kablem USB albo przez Bluetooth (Ustawienia, Pianino) i wybierz utwór z poziomem 1. W trybie
        "Czekam na Ciebie" utwór poczeka, aż naciśniesz podświetlone klawisze. Pomarańczowe nuty gra prawa ręka,
        niebieskie lewa.
      </p>
    </div>
  {/if}

  <div class="filters">
    <input type="search" bind:value={query} placeholder="Szukaj w moich utworach" aria-label="Szukaj w moich utworach" />
    <Choice
      label="Pokaż"
      value={filter}
      onchange={(value) => (filter = value)}
      options={[
        { value: 'all', label: 'Wszystkie' },
        { value: 'favorites', label: 'Ulubione' },
        { value: 'recordings', label: 'Moje nagrania' },
      ]}
    />
    <Choice
      label="Kolejność"
      value={sort}
      onchange={(value) => (sort = value)}
      options={[
        { value: 'recent', label: 'Ostatnio grane' },
        { value: 'title', label: 'Tytuł' },
        { value: 'difficulty', label: 'Od łatwych' },
      ]}
    />
  </div>

  {#if loaded && visible.length === 0}
    <p class="empty">
      {filter === 'favorites' ? 'Nie masz jeszcze ulubionych. Kliknij gwiazdkę przy utworze.' : 'Brak utworów pasujących do wyszukiwania.'}
    </p>
  {/if}

  <ol class="songs">
    {#each visible as song (song.id)}
      {@const stats = progress.get(song.id)}
      {@const medal = medalFor(stats?.bestScore ?? null)}
      <li>
        <div class="level" title="Poziom trudności">
          <span class="label">Poziom</span>
          <span>{song.difficulty ?? '-'}</span>
        </div>
        <div class="info">
          <h3>{song.title}</h3>
          <p class="muted">
            {[song.composer, formatClock(song.durationSec), song.origin.kind === 'recording' ? 'moje nagranie' : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div class="score">
          {#if stats}
            <strong>{formatPercent(stats.bestScore)}</strong>
            {@const caption = medal ? MEDAL_LABELS[medal] : stats.bestScore === null ? 'bez wyniku w tempie' : 'najlepszy wynik'}
            <span class="muted">{caption} · grane {stats.attempts}×</span>
          {:else}
            <span class="muted">jeszcze nie grane</span>
          {/if}
        </div>
        <div class="actions">
          <button class="primary" onclick={() => onplay(song.id)}>Graj</button>
          <button
            class="star"
            class:on={song.favorite}
            aria-pressed={song.favorite}
            aria-label={song.favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
            title={song.favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
            onclick={() => attempt(async () => {
              await setFavorite(song.id, !song.favorite);
              await refresh();
            })}
          >
            {song.favorite ? '★' : '☆'}
          </button>
          <button onclick={() => downloadMidi(song)} aria-label="Pobierz plik MIDI utworu {song.title}" title="Pobierz plik MIDI">Plik MIDI</button>
          <button class="remove" onclick={() => remove(song)} aria-label="Usuń utwór {song.title}" title="Usuń utwór">Usuń</button>
        </div>
      </li>
    {/each}
  </ol>
</div>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: 16px;
    flex-wrap: wrap;
    border-bottom: var(--rule);
    padding-bottom: 16px;
  }

  .tip {
    border-left: 10px solid var(--accent);
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    align-items: end;
  }

  .filters input {
    flex: 1;
    min-width: 220px;
  }

  .songs {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: var(--rule);
  }

  li {
    display: grid;
    grid-template-columns: 76px 1fr auto auto;
    gap: 16px;
    align-items: center;
    padding: 12px 0;
    border-bottom: var(--rule-thin);
  }

  .level {
    display: grid;
    justify-items: center;
    border: var(--rule);
    padding: 4px 0;
  }

  .level span:last-child {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 700;
    line-height: 1;
  }

  .level .label {
    font-size: 9px;
  }

  .score {
    display: grid;
    text-align: right;
  }

  .score strong {
    font-size: 24px;
    font-variant-numeric: tabular-nums;
  }

  .add {
    flex: 1 1 280px;
    min-width: 0;
    max-width: 480px;
  }

  .actions {
    display: flex;
    gap: 6px;
  }

  .star {
    font-size: 22px;
    width: var(--touch);
    padding: 0;
  }

  .star.on {
    color: var(--accent);
  }

  .remove {
    color: var(--fg-soft);
    border-color: transparent;
  }

  @media (max-width: 720px) {
    li {
      grid-template-columns: 60px 1fr;
    }

    .score {
      text-align: left;
      grid-column: 2;
    }

    .actions {
      grid-column: 1 / -1;
    }

    .actions .primary {
      flex: 1;
    }
  }
</style>
