<script lang="ts">
  /** Задачи по местам: поток → студент → что ждёт. */
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayWords } from '../shared/time.ts';
  import { taskAbout } from './task.ts';

  const {
    personId,
    streams = false,
    selected,
  }: {
    personId: string;
    streams?: boolean;
    /** Карточка рядом со списком; без неё нажатие ведёт к студенту в потоке. */
    selected?: string | null;
  } = $props();

  const tasks = $derived(
    school.tasksOf(personId).map((task) => ({ ...taskAbout(task), id: task.id, openedAt: task.openedAt })),
  );
  const groups = $derived([...Map.groupBy(tasks, ({ streamId }) => streamId)]);
</script>

{#each groups as [streamId, own] (streamId)}
  {#if streams}
    <h2 class="stream">{school.stream(streamId)?.title}</h2>
  {/if}
  <ul>
    {#each own as task (task.id)}
      <li>
        <a
          href={hrefTo({ screen: selected === undefined ? 'student' : 'tasks', itemId: task.cardId })}
          aria-current={selected === task.cardId ? 'true' : undefined}
        >
          <span class="min-w-0 flex-1">
            <span class="who">{task.name}</span>
            <span class="what">{task.title}</span>
          </span>
          <span class="when">{dayWords(Date.parse(task.openedAt), school.now, school.timeZone)}</span>
          <ChevronRight aria-hidden="true" />
        </a>
      </li>
    {/each}
  </ul>
{:else}
  <p class="mt-1 text-muted">Все задачи разобраны.</p>
{/each}

<style>
  .stream {
    margin-top: 1.25rem;
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 750;
  }

  /* Поток — линия, студенты — остановки на ней. */
  li {
    position: relative;
    padding-left: 1.75rem;

    &::before {
      position: absolute;
      inset: 0 auto 0 0.4375rem;
      width: 0.375rem;
      background: var(--road);
      content: '';
    }

    &:first-child::before {
      top: 50%;
    }

    &:last-child::before {
      bottom: 50%;
    }

    &::after {
      position: absolute;
      top: 50%;
      left: 0.625rem;
      width: 0.875rem;
      height: 0.875rem;
      background: var(--wait-text);
      box-shadow: 0 0 0 0.1875rem var(--sheet);
      transform: translate(-50%, -50%) rotate(45deg);
      content: '';
    }
  }

  a {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    min-height: 3.75rem;
    padding-block: 0.5rem;
    border-bottom: 1px solid var(--line);
    line-height: 1.25;

    & :global(svg) {
      width: 1.25rem;
      height: 1.25rem;
      flex: none;
      color: var(--muted);
    }

    &[aria-current] {
      margin-inline: -0.5rem -0.75rem;
      padding-inline: 0.5rem 0.75rem;
      border-radius: 0.5rem;
      background: color-mix(in oklab, var(--here) 13%, var(--bg));
    }

    &:hover .who {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .who {
    display: block;
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 700;
  }

  .what {
    display: block;
    color: var(--wait-text);
    font-weight: 600;
  }

  .when {
    flex: none;
    color: var(--muted);
    font-size: 1rem;
  }
</style>
