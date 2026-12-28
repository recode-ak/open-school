<script lang="ts">
  import type { Person, Task } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { type Decision, reminderDay } from '../shared/tasks.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import { days } from '../shared/words.ts';
  import Action from './Action.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const {
    task,
    person,
    sending,
    failed,
    decide,
  }: {
    task: Extract<Task, { kind: 'student-idle' }>;
    person: Person;
    sending: boolean;
    failed: boolean;
    decide: (decision: Decision) => void;
  } = $props();

  const record = $derived(school.record(task.recordId));
  const current = $derived(
    record && progressOf(school.moduleOf(record), record.currentStepId).current,
  );

  let later = $state(false);
  const terms = [
    { days: 7, title: 'Через неделю' },
    { days: 14, title: 'Через две недели' },
  ] as const;
  const dayIn = (count: number) =>
    dayTitle(reminderDay(count, { now: school.now, timeZone: school.timeZone }));
</script>

{#if record}
  <dl class="a-facts mt-4 lg:mt-8">
    <div>
      <dt>Последнее занятие</dt>
      <dd>
        {record.lastStudiedAt
          ? dayTitle(dayOf(Date.parse(record.lastStudiedAt), person.timeZone))
          : 'Ещё не было'}
        {#if record.idle}
          <span class="text-muted">Прошло {days(record.idle.days)}</span>
        {/if}
      </dd>
    </div>
    {#if current}
      <div>
        <dt>Где остановка</dt>
        <dd>
          {current.lesson.title}
          <span class="text-muted">
            Проект {current.projectNumber}, шаг {current.stepNumber} из {current.lesson
              .steps.length}
          </span>
        </dd>
      </div>
    {/if}
    {#if record.idle}
      <div>
        <dt>Запись «перестал учиться»</dt>
        <dd>
          {dayTitle(record.idle.lapsesOn)}
          <span class="text-muted">Не до учёбы — предложи паузу</span>
        </dd>
      </div>
    {/if}
  </dl>
  <a
    class="a-quiet mt-1 -ml-3 self-start"
    href={hrefTo({ screen: 'student', itemId: record.id })}>Вся карточка</a
  >

  <div class="a-action a-dock">
    {#if failed}
      <div class="basis-full"><NotRecorded /></div>
    {/if}
    {#if later}
      <fieldset class="w-full lg:w-auto">
        <legend class="text-lg font-semibold">Когда напомнить тебе?</legend>
        <p class="pt-1 pb-3 text-pretty lg:max-w-2xl">
          Студенту придёт сообщение, что ты знаешь о простое.
          {#if record.idle}
            Запись «перестал учиться» — {dayTitle(record.idle.lapsesOn)}, напоминание
            её не сдвигает.
          {/if}
        </p>
        <div class="flex flex-col gap-2 lg:flex-row">
          {#each terms as { days: count, title } (count)}
            <button
              type="button"
              class="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-ink px-4 text-lg whitespace-nowrap lg:gap-6 lg:px-5 font-semibold hover:bg-surface"
              disabled={sending}
              onclick={() => decide({ kind: 'remind', days: count })}
            >
              {title} <span class="font-normal">{dayIn(count)}</span>
            </button>
          {/each}
          <button
            type="button"
            class="flex min-h-14 items-center rounded-2xl border-2 border-ink px-5 text-lg font-semibold hover:bg-surface"
            disabled={sending}
            onclick={() => decide({ kind: 'remind', days: null })}
          >
            Не напоминать
          </button>
        </div>
      </fieldset>
      <button type="button" class="a-quiet" onclick={() => (later = false)}>
        Отмена
      </button>
    {:else}
      <Action
        class="max-lg:w-full lg:min-w-60"
        href={hrefTo({ screen: 'telegram', itemId: record.personId })}>Написать</Action
      >
      <button type="button" class="a-quiet" onclick={() => (later = true)}>
        Напомнить позже
      </button>
    {/if}
  </div>
{/if}
