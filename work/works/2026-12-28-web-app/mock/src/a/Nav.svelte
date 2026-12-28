<script lang="ts">
  import CircleDot from '@lucide/svelte/icons/circle-dot';
  import GraduationCap from '@lucide/svelte/icons/graduation-cap';
  import ListTodo from '@lucide/svelte/icons/list-todo';
  import type { Snippet } from 'svelte';
  import { formatRoute, partOf, type Route, type Screen } from '../shared/route.ts';
  import { school } from '../shared/school.svelte.ts';

  const { route, children }: { route: Route; children: Snippet } = $props();

  const items = [
    { screen: 'now', title: 'Сейчас', Icon: CircleDot },
    { screen: 'tasks', title: 'Задачи', Icon: ListTodo },
    { screen: 'school', title: 'Школа', Icon: GraduationCap },
  ] as const;

  /** Без учёбы и заявки разделов нет: один экран и то, что из него открыто. */
  const newcomer = $derived(school.isNewcomer(route.personId));

  const waiting = $derived(school.tasksOf(route.personId).length);

  /** Раздел, внутри которого открыт экран. */
  const section = $derived.by((): Screen => {
    switch (route.screen) {
      case 'school':
      case 'course':
      case 'person':
        return 'school';
      case 'tasks':
        return 'tasks';
      default:
        return 'now';
    }
  });

  const hrefOf = (screen: Screen) =>
    formatRoute(partOf(route, { screen }));
</script>

{#if newcomer}
  <header class="mx-auto flex h-14 max-w-5xl items-center px-(--page) lg:h-20">
    <a class="flex h-11 items-center text-lg font-semibold" href={hrefOf('now')}>
      Open School
    </a>
  </header>
{:else}
<!-- Компьютер: строка сверху. -->
<header class="hidden lg:block">
  <div class="mx-auto flex h-20 max-w-5xl items-center gap-10 px-(--page) text-lg">
    <span class="font-semibold">Open School</span>
    <nav aria-label="Разделы">
      <ul class="flex gap-8">
        {#each items as { screen, title } (screen)}
          {const active = $derived(section === screen)}
          <li>
            <a
              href={hrefOf(screen)}
              aria-current={active ? 'page' : undefined}
              class={[
                'flex h-11 items-center border-b-2',
                active
                  ? 'border-ink font-semibold'
                  : 'border-transparent text-muted hover:text-ink',
              ]}
              >{title}{#if screen === 'tasks' && waiting > 0}<span
                  class="ml-1.5 tabular-nums">{waiting}</span
                >{/if}</a
            >
          </li>
        {/each}
      </ul>
    </nav>
    <span class="ml-auto text-muted">{school.person(route.personId)?.name}</span>
  </div>
</header>

{/if}

<main
  class="mx-auto max-w-5xl max-lg:pb-(--tabs)"
  style:--tabs={newcomer ? '0rem' : undefined}
  style:--top={newcomer ? '3.5rem' : undefined}
>
  {@render children()}
</main>

{#if !newcomer}
<!-- Телефон: внизу, под большим пальцем. -->
<nav
  aria-label="Разделы"
  class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg lg:hidden"
  style:padding-bottom="env(safe-area-inset-bottom)"
>
  <ul class="grid h-16 grid-cols-3">
    {#each items as { screen, title, Icon } (screen)}
      {const active = $derived(section === screen)}
      <li>
        <a
          href={hrefOf(screen)}
          aria-current={active ? 'page' : undefined}
          class={[
            'flex h-full flex-col items-center justify-center gap-1 text-[13px] focus-visible:-outline-offset-4',
            active ? 'font-semibold' : 'text-muted',
          ]}
        >
          <span class="relative">
            <Icon
              class="size-6"
              strokeWidth={active ? 2.4 : 1.8}
              aria-hidden="true"
            />
            {#if screen === 'tasks' && waiting > 0}
              <span
                class="absolute -top-1.5 left-4 min-w-5 rounded-full bg-ink px-1 text-center text-xs leading-5 font-semibold text-bg tabular-nums"
                >{waiting}</span
              >
            {/if}
          </span>
          {title}
        </a>
      </li>
    {/each}
  </ul>
</nav>
{/if}

<style>
  :global(:root) {
    --tabs: calc(4rem + env(safe-area-inset-bottom));
  }
</style>
