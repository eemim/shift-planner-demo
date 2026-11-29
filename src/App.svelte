<script lang="ts">
  import SolverCheck from './components/SolverCheck.svelte';
  import { strings } from './lib/uiText';
</script>

<main>
  <h1>{strings.appTitle}</h1>
  <p>{strings.appSubtitle}</p>
  <SolverCheck />
</main>
