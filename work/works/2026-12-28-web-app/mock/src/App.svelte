<script lang="ts">
  import AppA from './a/AppA.svelte';
  import AppB from './b/AppB.svelte';
  import Entry from './shared/Entry.svelte';
  import MockBar from './shared/MockBar.svelte';
  import { router } from './shared/router.svelte.ts';

  const route = $derived(router.route);

  $effect(() => {
    document.documentElement.dataset.concept = route?.concept ?? 'entry';
  });
</script>

{#if route}
  <MockBar {route} />
  {#key `${route.concept}/${route.personId}`}
    {#if route.concept === 'a'}
      <AppA {route} />
    {:else}
      <AppB {route} />
    {/if}
  {/key}
{:else}
  <Entry />
{/if}
