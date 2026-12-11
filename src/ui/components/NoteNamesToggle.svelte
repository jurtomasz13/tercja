<script lang="ts">
  import { settings, updateSettings } from '../../settings/settings.svelte';
  import { attempt } from '../errors.svelte';
  import Toggle from './Toggle.svelte';
</script>

<!-- One switch for one setting, shown both in the settings screen and beside the song. -->
<Toggle
  label="Pokazuj nazwy nut"
  description="Nazwy nut na klawiszach i spadających nutach."
  checked={settings.showNoteNames}
  onchange={(showNoteNames) => attempt(() => updateSettings({ showNoteNames }))}
/>
