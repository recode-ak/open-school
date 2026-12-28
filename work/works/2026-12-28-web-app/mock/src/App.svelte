<script lang="ts">
  import AppA from './a/AppA.svelte';
  import Entry from './shared/Entry.svelte';
  import MockBar from './shared/MockBar.svelte';
  import { router } from './shared/router.svelte.ts';

  // Концепция Б ещё не построена: её адреса ведут на вход.
  const route = $derived(router.route?.concept === 'a' ? router.route : null);

  $effect(() => {
    document.documentElement.dataset.concept = route?.concept ?? 'entry';
  });
</script>

{#if route}
  <MockBar {route} />
  {#key route.personId}
    <AppA {route} />
  {/key}
{:else}
  <Entry />
{/if}
