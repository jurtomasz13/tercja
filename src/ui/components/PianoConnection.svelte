<script lang="ts">
  import { onMount } from 'svelte';
  import { onKey } from '../../midi/keyInput';
  import { connectBluetooth, connectMidi, midi } from '../../midi/midiAccess.svelte';
  import { noteName } from '../../midi/noteNames';
  import { settings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';

  let lastKey: string | null = $state(null);

  onMount(() =>
    onKey((event) => {
      if (event.type === 'on' && event.source === 'piano') lastKey = noteName(event.pitch, settings.noteNaming, true);
    }),
  );
</script>

{#if midi.devices.length > 0}
  <p class="ok">Podłączone: {midi.devices.join(', ')}</p>
  <p>Naciśnij klawisz na pianinie, żeby sprawdzić połączenie. Ostatni klawisz: <strong>{lastKey ?? 'jeszcze żaden'}</strong></p>
{/if}

{#if midi.status === 'unsupported'}
  <p class="warn">
    Ta przeglądarka nie potrafi odczytać pianina. Otwórz aplikację w Google Chrome albo Microsoft Edge na komputerze,
    albo w Google Chrome na telefonie z Androidem.
  </p>
{:else if midi.status === 'denied'}
  <p class="warn">
    Przeglądarka nie dała dostępu do urządzeń MIDI. Kliknij ikonę kłódki obok adresu strony, zezwól na "Urządzenia
    MIDI" i odśwież stronę.{midi.errorMessage ? ` Szczegóły: ${midi.errorMessage}` : ''}
  </p>
{:else if midi.status === 'ready' && midi.devices.length === 0}
  <p class="warn">Nie widzę pianina. Sprawdź kabel i czy pianino jest włączone. Lista odświeża się sama.</p>
{/if}

<div class="button-grid">
  {#if midi.status === 'idle' || midi.status === 'asking'}
    <button class="primary" onclick={connectMidi}>Połącz kablem USB</button>
  {/if}
  {#if midi.bluetoothSupported && midi.devices.length === 0}
    <button disabled={midi.bluetoothConnecting} onclick={() => attempt(connectBluetooth)}>
      {midi.bluetoothConnecting ? 'Łączę...' : 'Połącz przez Bluetooth'}
    </button>
  {/if}
</div>
{#if !midi.bluetoothSupported}
  <p class="muted">
    Połączenie przez Bluetooth działa w Google Chrome i Microsoft Edge na komputerze oraz w Google Chrome na telefonie
    z Androidem. Ta przeglądarka go nie obsługuje, dlatego nie ma tu przycisku Bluetooth.
  </p>
{:else if midi.devices.length > 0}
  <p class="muted">Przycisk Bluetooth wróci po odłączeniu pianina. Dwa połączenia naraz dublowałyby klawisze.</p>
{/if}

<details>
  <summary>Jak podłączyć pianino kablem USB</summary>
  <ol>
    <li>
      Potrzebny jest kabel USB z wtykiem typu B (kwadratowym) do kwadratowego gniazda z tyłu pianina. W Rolandzie
      gniazdo nazywa się "USB Computer", w Yamasze "USB TO HOST". Gniazdo "USB Memory" jest na pendrive'a i tu się nie
      nadaje.
    </li>
    <li>Komputer: drugi koniec kabla do zwykłego gniazda USB. Sterownik nie jest potrzebny.</li>
    <li>
      Telefon z Androidem: kabel z wtykiem USB-C na drugim końcu albo przejściówka OTG. Żeby telefon ładował się
      w czasie gry, potrzebny jest hub USB-C z gniazdem na ładowarkę (Power Delivery).
    </li>
    <li>Włącz pianino, potem kliknij "Połącz kablem USB" i zezwól na dostęp do urządzeń MIDI.</li>
    <li>Nadal nic? Kabel może służyć tylko do ładowania. Spróbuj innego kabla i zamknij inne programy do pianina.</li>
  </ol>
</details>

{#if midi.bluetoothSupported}
  <details>
    <summary>Jak połączyć pianino przez Bluetooth</summary>
    <ol>
      <li>Włącz pianino i Bluetooth w telefonie albo komputerze. Pianina nie trzeba parować w ustawieniach systemu.</li>
      <li>
        Kliknij "Połącz przez Bluetooth" i wybierz pianino z listy, na przykład "FP-30X MIDI". Jeśli telefon zapyta
        o dostęp do urządzeń w pobliżu albo lokalizacji, zezwól.
      </li>
      <li>Po zamknięciu albo odświeżeniu aplikacji wybierz pianino z listy jeszcze raz.</li>
      <li>
        Pianina nie ma na liście? Pianino łączy się przez Bluetooth tylko z jednym urządzeniem naraz. Rozłącz je
        z innym telefonem, tabletem albo aplikacją, na przykład Roland Piano App.
      </li>
      <li>Łącz pianino jednym sposobem: kablem albo przez Bluetooth. Oba naraz dadzą każdy klawisz podwójnie.</li>
    </ol>
  </details>
{/if}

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
