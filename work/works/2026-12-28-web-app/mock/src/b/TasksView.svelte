<script lang="ts">
  /** Задачи: у ментора — по местам, у студента — почти всегда «Задач нет». */
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import { untrack } from 'svelte';
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import { days, tasks as tasksWord, unbroken } from '../shared/words.ts';
  import Frame from './Frame.svelte';
  import { lessonPlace } from './road.ts';
  import { wide } from './screen.svelte.ts';
  import StudentCard from './StudentCard.svelte';
  import { taskAbout } from './task.ts';
  import { placePart, type Viewer } from './viewer.ts';
  import WaitingList from './WaitingList.svelte';

  const { route, viewer }: { route: Route; viewer: Viewer } = $props();

  const personId = $derived(route.personId);
  const tasks = $derived(school.tasksOf(personId));
  const record = $derived(viewer.kind === 'student' ? viewer.record : null);
  const stalled = $derived(tasks.some(({ kind }) => kind === 'study-stalled'));
  const place = $derived(record ? lessonPlace(school.moduleOf(record), record.currentStepId) : null);

  /** Решение остаётся на виду: первая задача запомнена, а не берётся заново. */
  const first = untrack(() => {
    const task = school.tasksOf(route.personId)[0];
    return viewer.kind === 'mentor' && task ? taskAbout(task).cardId : null;
  });
  const isLast = $derived(
    first !== null &&
      (school.record(first) ?? school.request(first))?.personId === school.decided.at(-1)?.personId,
  );
  const cardId = $derived(route.itemId ?? (tasks.length > 0 || isLast ? first : null));
  const beside = $derived(viewer.kind === 'mentor' && wide.current && cardId !== null);
  /** Места рядом нет: карточка вместо списка. */
  const over = $derived(viewer.kind === 'mentor' && !wide.current && route.itemId !== null);
</script>

{#snippet card()}
  {#if viewer.kind === 'mentor' && cardId}
    {const id = $derived(school.record(cardId)?.streamId ?? school.request(cardId)?.streamId ?? null)}
    {#key cardId}
      <StudentCard id={cardId} stream={school.stream(id) ?? viewer.stream} mentorId={personId} from="tasks" />
    {/key}
  {/if}
{/snippet}

<Frame aside={beside ? card : undefined} asideLabel="Карточка студента">
  {#if over}
    <a
      class="b-link -mt-2 mb-1"
      href={hrefTo({ screen: 'tasks' })}
      onclick={(event) => {
        event.preventDefault();
        router.back({ screen: 'tasks' });
      }}
    >
      <ArrowLeft aria-hidden="true" /> Задачи
    </a>
    {@render card()}
  {:else}
  <h1 class="b-title" tabindex="-1" data-focus>
    {viewer.kind === 'mentor' && tasks.length > 0 ? `Ждёт тебя: ${tasksWord(tasks.length)}` : 'Задачи'}
  </h1>

  {#if viewer.kind === 'mentor'}
    {#if tasks.length > 0}
      <p class="mt-1 text-muted">Решение — у студента, рядом с его прогрессом.</p>
      <WaitingList {personId} streams selected={beside ? cardId : null} />
    {:else}
      <p class="mt-3 text-lg font-semibold">Все задачи разобраны</p>
      {#if school.decided.length > 0}
        <ul class="mt-2">
          {#each school.decided as { personId: id, text }, index (index)}
            <li class="py-1">{school.person(id)?.name}: {text}</li>
          {/each}
        </ul>
      {/if}
      <a class="b-link mt-2" href={hrefTo(placePart('stream', viewer))}>К потоку</a>
    {/if}
  {:else if stalled && record}
    <section class="mt-4">
      <h2 class="b-h2">Учёба стоит</h2>
      {#if record.idle}
        <p class="mt-1 max-w-lg">
          Без занятий: {days(record.idle.days)}. Если сейчас не до учёбы, можно взять паузу: её дни не
          считаются. Не начнёшь занятие — {dayTitle(record.idle.lapsesOn)} запишем, что ты перестал
          учиться.
        </p>
      {/if}
      <div class="mt-4 flex flex-wrap gap-2.5">
        <a class="b-btn b-btn-main" href={hrefTo({ screen: 'now' })}>К учёбе</a>
        <a class="b-btn b-btn-line" href={hrefTo({ screen: 'pause' })}>Взять паузу</a>
      </div>
      <a class="b-link mt-2" href={hrefTo({ screen: 'leave' })}>Покинуть учёбу</a>
    </section>
  {:else}
    <p class="mt-3 text-lg font-semibold">Задач нет</p>
    <p class="mt-1 max-w-lg">
      {#if viewer.kind === 'applicant'}
        Заявку решает ментор, от тебя сейчас ничего не нужно. Программу можно читать уже сейчас.
      {:else if viewer.kind === 'enrolled'}
        Когда ментор запустит поток, придёт сообщение. Программу можно читать уже сейчас.
      {:else if viewer.kind === 'left' && school.returnOf(viewer.record).kind === 'asked'}
        Просьбу вернуться решает ментор, от тебя сейчас ничего не нужно.
      {:else}
        От тебя никто ничего не ждёт. Здесь появится то, что нужно решить: например, что дальше после
        итога.
      {/if}
    </p>
    <a class="here" href={hrefTo({ screen: 'now' })}>
      <span class="dot" aria-hidden="true"></span>
      <span>
        {#if place && record}
          <span class="block text-muted">Ты здесь: проект {place.projectNumber}, урок {place.lessonInProject}</span>
          <span class="to">{unbroken(place.lesson.title)}</span>
        {:else}
          <span class="to">К программе</span>
        {/if}
      </span>
    </a>
  {/if}
  {/if}
</Frame>

<style>
  .here {
    display: flex;
    position: relative;
    align-items: center;
    gap: 0.875rem;
    max-width: 30rem;
    min-height: 4rem;
    margin-top: 1.5rem;
    padding-left: 0.25rem;
    line-height: 1.3;

    &:hover .to {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .here::before {
    position: absolute;
    z-index: 0;
    top: -0.5rem;
    bottom: -0.5rem;
    left: 0.75rem;
    width: 0.625rem;
    border-radius: 0.3125rem;
    background: linear-gradient(var(--done) 50%, var(--road) 50%);
    content: '';
  }

  .dot {
    z-index: 1;
    flex: none;
    width: 1.625rem;
    height: 1.625rem;
    border: 0.25rem solid var(--sheet);
    border-radius: 50%;
    background: var(--here);
    box-shadow: 0 0 0 0.1875rem var(--here);
  }

  .to {
    font-family: var(--font-sign);
    font-size: 1.25rem;
    font-weight: 700;
  }
</style>
