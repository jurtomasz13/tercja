<script lang="ts">
  import { click, outputLatencyMs, startAudio } from '../../audio/piano.svelte';
  import { onKey } from '../../midi/keyInput';
  import { estimateLatency } from '../../practice/latency';
  import { settings, updateSettings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';

  const LEAD_IN = 4;
  const MEASURED = 8;
  const INTERVAL_MS = 600;
  const START_DELAY_MS = 400;

  let running = $state(false);
  let message: string | null = $state(null);

  function run(): void {
    startAudio();
    running = true;
    message = null;
    const presses: number[] = [];
    const stop = onKey((event) => {
      if (event.type === 'on' && event.source === 'piano') presses.push(event.time);
    });
    const startAt = performance.now() + START_DELAY_MS + outputLatencyMs();
    const clickTimes: number[] = [];
    for (let i = 0; i < LEAD_IN + MEASURED; i++) {
      click(i < LEAD_IN, (START_DELAY_MS + i * INTERVAL_MS) / 1000);
      if (i >= LEAD_IN) clickTimes.push(startAt + i * INTERVAL_MS);
    }
    setTimeout(() => {
      stop();
      running = false;
      const latency = estimateLatency(clickTimes, presses);
      if (latency === null) {
        message = 'Za mało naciśnięć w rytm stuknięć. Spróbuj jeszcze raz i naciskaj klawisz na każde niskie stuknięcie.';
        return;
      }
      message = `Opóźnienie ustawione na ${latency} ms.`;
      void attempt(() => updateSettings({ latencyMs: latency }));
    }, START_DELAY_MS + (LEAD_IN + MEASURED + 1) * INTERVAL_MS);
  }
</script>

<div class="calibration">
  <p>
    Usłyszysz 4 wysokie stuknięcia na przygotowanie, a potem 8 niższych. Na każde niższe naciśnij dowolny klawisz
    pianina, starając się trafić równo ze stuknięciem.
  </p>
  <div class="row">
    <button class="primary" disabled={running} onclick={run}>{running ? 'Słuchaj i naciskaj...' : 'Zmierz opóźnienie'}</button>
    <span>Teraz: {settings.latencyMs} ms</span>
  </div>
  {#if message}<p>{message}</p>{/if}
</div>

<style>
  .calibration {
    display: grid;
    gap: 10px;
  }
</style>
