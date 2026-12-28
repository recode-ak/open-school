<script lang="ts">
  /** Дальше — polis или dev: переход нарисован, наружу макет не ходит. */
  import type { Route } from '../shared/route.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';

  const { route }: { route: Route } = $props();

  const name = $derived(school.person(route.itemId ?? '')?.name);
</script>

<svelte:head><title>{route.screen} — Макет школы</title></svelte:head>

<main class="mx-auto max-w-2xl px-5 py-12 lg:py-24">
  <p class="font-mono text-sm text-muted">Макет</p>
  <h1 class="mt-3 text-4xl font-semibold tracking-tight lg:text-5xl">
    Здесь откроется {route.screen}{name ? `: ${name}` : ''}
  </h1>
  <p class="mt-4 text-lg text-muted">
    Это отдельное приложение со своими экранами, в макете их нет.
  </p>
  <button
    type="button"
    class="mt-8 min-h-14 rounded-2xl border-2 border-ink px-6 text-lg font-semibold max-sm:w-full"
    onclick={() => router.back({ screen: 'users', itemId: route.itemId })}
    >Вернуться в users</button
  >
</main>
