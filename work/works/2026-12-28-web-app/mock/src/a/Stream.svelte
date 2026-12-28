<script lang="ts">
  /** «Сейчас» ментора: поток, разложенный по причинам. */
  import type { Person, Stream, Task } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { headline, signOf, signText, type StreamRow } from '../shared/stream.ts';
  import { dayTitle, dayWords } from '../shared/time.ts';
  import Action from './Action.svelte';

  const { person, stream }: { person: Person; stream: Stream } = $props();

  const groups = $derived(school.groupsOf(stream));
  const tasks = $derived(school.tasksOf(person.id));

  const sections = $derived(
    (
      [
        ['Ждут тебя', groups.waiting],
        ['Без занятий', groups.silent],
        ['На паузе', groups.paused],
        ['Занимаются', groups.studying],
        ['С итогом', groups.finished],
        ['Ушли', groups.left],
      ] as const
    ).filter(([, rows]) => rows.length > 0),
  );

  /** Что случилось: у ждущих — просьба, у остальных — как идёт учёба. */
  const whatOf = ({ record, request, task }: StreamRow): string => {
    if (request)
      return `Заявка в поток, ${dayWords(Date.parse(request.requestedAt), school.now, person.timeZone)}`;
    if (task?.kind === 'return-request')
      return `Просьба вернуться, ${dayWords(Date.parse(task.openedAt), school.now, person.timeZone)}`;
    if (!record) return '';
    const sign = signOf(record);
    const back = school.decided.some(({ personId }) => personId === record.personId);
    return back && sign.kind === 'studied'
      ? 'Снова в потоке'
      : signText(sign, school.now, person.timeZone);
  };

  /** Что можно сделать прямо из строки. */
  const deedOf = (task: Task): string =>
    task.kind === 'outcome-due' ? 'Поставить итог' : 'Решить';

  const reminder = (recordId: string): string | null => {
    const day = school.reminderOf(recordId);
    if (day === undefined) return null;
    return day === null ? 'без напоминаний' : `напомним ${dayTitle(day)}`;
  };
</script>

<svelte:head><title>Сейчас — Макет школы</title></svelte:head>

<section class="px-(--page) pt-8 lg:pt-16" aria-label="Что сейчас">
  <p class="text-lg text-muted">{stream.title}</p>
  <h1
    class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:mt-4 lg:max-w-4xl lg:text-7xl lg:leading-[1.03]"
  >
    {headline(groups.waiting.length, groups.silent.length)}
  </h1>
  {#if tasks.length > 0}
    <Action
      class="mt-7 max-lg:w-full lg:mt-10 lg:inline-flex"
      href={hrefTo({ screen: 'tasks' })}
    >
      Разобрать задачи: {tasks.length}
    </Action>
  {:else}
    <p class="mt-4 text-xl lg:mt-6 lg:text-2xl">Решения никто не ждёт.</p>
  {/if}
</section>

<div class="px-(--page) pt-10 pb-10 lg:pt-20 lg:pb-24">
  {#each sections as [title, rows], index (title)}
    <section
      class="pb-9 lg:grid lg:grid-cols-[14rem_1fr] lg:pb-12"
      aria-labelledby="group-{index}"
    >
      <h2
        id="group-{index}"
        class="pb-2 text-2xl font-semibold tracking-tight lg:pt-4 lg:pb-0"
      >
        {title}
        <span class="font-normal text-muted">{rows.length}</span>
      </h2>
      <ul>
        {#each rows as row (row.personId)}
          {const name = $derived(school.person(row.personId)?.name)}
          {const record = $derived(row.record)}
          {const progress = $derived(
            record && progressOf(school.moduleOf(record), record.currentStepId),
          )}
          {const promised = $derived(record && reminder(record.id))}
          <li class="flex items-center gap-2 border-b border-line">
            <a
              class="group min-w-0 flex-1 py-3.5 lg:grid lg:grid-cols-[9rem_1fr_9rem] lg:items-baseline lg:gap-x-4 lg:py-4"
              href={hrefTo(
                record
                  ? { screen: 'student', itemId: record.id }
                  : { screen: 'person', itemId: row.personId },
              )}
            >
              <span
                class="block text-xl font-semibold decoration-line decoration-2 underline-offset-4 group-hover:underline"
                >{name}</span
              >
              <span class="block text-lg lg:text-xl">
                {whatOf(row)}{#if promised}, {promised}{/if}
              </span>
              {#if progress?.current}
                <span class="block text-muted lg:text-lg">
                  {school.partMissing
                    ? 'Прогресс: данные не получены'
                    : `Проект ${progress.current.projectNumber} из ${progress.projectsTotal}`}
                </span>
              {/if}
            </a>
            <span class="-mr-3 shrink-0 lg:w-44 lg:text-right">
              {#if row.task && row.task.kind !== 'student-idle'}
                <a
                  class="a-quiet"
                  href={hrefTo({ screen: 'tasks', itemId: row.task.id })}
                  aria-label="{deedOf(row.task)}: {name}">{deedOf(row.task)}</a
                >
              {:else if record && signOf(record).kind === 'silent'}
                <a
                  class="a-quiet"
                  href={hrefTo({ screen: 'telegram', itemId: row.personId })}
                  aria-label="Написать: {name}">Написать</a
                >
              {/if}
            </span>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>
