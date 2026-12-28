<script lang="ts">
  /** Дальше — уже не школа: чат нарисован, наружу макет ничего не открывает. */
  import type { Person } from '../../data/mock.types.ts';
  import { router } from '../shared/router.svelte.ts';

  const { person }: { person: Person | null } = $props();
</script>

<svelte:head><title>Telegram — Макет школы</title></svelte:head>

<main
  class="mx-auto flex max-w-xl flex-col px-(--page) py-4 sm:py-6 lg:py-16"
  style:min-height="calc(100svh - 2.75rem)"
>
  <p class="font-mono text-sm text-muted">Макет: дальше откроется Telegram</p>
  <div
    class="mt-3 flex flex-1 flex-col rounded-3xl border-2 border-dashed border-line lg:max-h-[34rem]"
  >
    <div class="flex items-center gap-4 border-b-2 border-dashed border-line px-5 py-3">
      <span
        class="grid size-12 place-items-center rounded-full bg-surface text-xl font-semibold"
        aria-hidden="true">{person?.name.charAt(0)}</span
      >
      <h1 class="text-2xl font-semibold tracking-tight">{person?.name}</h1>
    </div>
    <p class="my-auto px-8 py-5 text-center text-lg text-balance text-muted">
      Чат с человеком, а не со школой: переписку школа не видит.
    </p>
  </div>
  <button
    type="button"
    class="mt-5 h-16 rounded-2xl border-2 border-ink px-6 text-xl font-semibold"
    onclick={() => router.back({ screen: 'now' })}>Вернуться в школу</button
  >
</main>
