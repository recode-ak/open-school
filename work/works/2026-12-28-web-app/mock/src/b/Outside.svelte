<script lang="ts">
  /** За пределами школы: переход нарисован, наружу макет не ходит. */
  import type { Route } from '../shared/route.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import Frame from './Frame.svelte';

  const { route }: { route: Route } = $props();

  const name = $derived(school.person(route.itemId ?? '')?.name);
</script>

<Frame>
  <p class="mock">Макет</p>
  <h1 class="b-title" tabindex="-1" data-focus>
    {#if route.screen === 'telegram'}
      Здесь откроется Telegram{name ? `: переписка, ${name}` : ''}
    {:else if route.screen === 'leave'}
      Появится в следующем показе
    {:else}
      Страница в users
    {/if}
  </h1>
  <p class="mt-2 max-w-lg">
    {#if route.screen === 'telegram'}
      Кнопка «Написать» ведёт прямо в Telegram, сообщений через школу нет.
    {:else if route.screen === 'leave'}
      «Покинуть учёбу»: что будет с местом и прогрессом, и подтверждение.
    {:else}
      Она живёт в другом приложении. В макете такая страница есть только у Айдара.
    {/if}
  </p>
  <button class="b-btn b-btn-main mt-5" onclick={() => router.back({ screen: 'now' })}>Вернуться</button>
</Frame>

<style>
  .mock {
    display: inline-block;
    margin-bottom: 0.5rem;
    padding: 0.125rem 0.5rem;
    background: var(--mock-bg);
    color: var(--mock-ink);
    font-family: var(--font-mono);
    font-size: 0.875rem;
  }
</style>
