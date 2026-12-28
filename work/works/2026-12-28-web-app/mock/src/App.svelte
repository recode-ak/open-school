<script lang="ts">
  import AppA from './a/AppA.svelte';
  import AppB from './b/AppB.svelte';
  import Entry from './shared/Entry.svelte';
  import MockBar from './shared/MockBar.svelte';
  import { router } from './shared/router.svelte.ts';
  import Elsewhere from './users/Elsewhere.svelte';
  import { usersPersonOf } from './users/page.svelte.ts';
  import PersonScreen from './users/PersonScreen.svelte';

  const route = $derived(router.route);
  /** О ком открыта страница users: она одна на обе концепции. */
  const inUsers = $derived(usersPersonOf(route));
  /** Дальше users — polis и dev: нарисованы одной заглушкой. */
  const elsewhere = $derived(route !== null && ['polis', 'dev'].includes(route.screen));

  $effect(() => {
    document.documentElement.dataset.concept =
      !route || elsewhere ? 'entry' : inUsers ? 'users' : route.concept;
  });

  // Ушли в другое приложение или вернулись: экран — на своём месте.
  const app = $derived(inUsers ? 'users' : elsewhere ? 'elsewhere' : 'school');
  let shown = 'school';
  $effect(() => {
    if (app === shown) return;
    shown = app;
    scrollTo(0, router.scroll);
  });
</script>

{#if route}
  <MockBar {route} />
  {#key `${route.concept}/${route.personId}`}
    {#if elsewhere}
      <Elsewhere {route} />
    {:else if inUsers}
      <PersonScreen {route} person={inUsers} />
    {:else if route.concept === 'a'}
      <AppA {route} />
    {:else}
      <AppB {route} />
    {/if}
  {/key}
{:else}
  <Entry />
{/if}
