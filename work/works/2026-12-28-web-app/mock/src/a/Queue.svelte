<script lang="ts">
  /** Очередь решений: одно на экран, решил — на его месте следующее. */
  import { fly } from 'svelte/transition';
  import { prefersReducedMotion } from 'svelte/motion';
  import type { Person, Task } from '../../data/mock.types.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import type { Decision } from '../shared/tasks.ts';
  import { daysAgo } from '../shared/time.ts';
  import { days, tasks as taskCount } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Steps from './Steps.svelte';
  import TaskIdle from './TaskIdle.svelte';
  import TaskOutcome from './TaskOutcome.svelte';
  import TaskRequest from './TaskRequest.svelte';
  import TaskReturn from './TaskReturn.svelte';
  import TaskStalled from './TaskStalled.svelte';

  const { person, taskId }: { person: Person; taskId: string | null } = $props();

  const tasks = $derived(school.tasksOf(person.id));
  const task = $derived(tasks.find(({ id }) => id === taskId) ?? tasks[0] ?? null);
  const others = $derived(tasks.filter((other) => other !== task));
  const last = $derived(school.decided.at(-1) ?? null);

  const nameOf = (about: Task) => {
    const personId =
      'recordId' in about
        ? school.record(about.recordId)?.personId
        : school.request(about.requestId)?.personId;
    return school.person(personId ?? '')?.name ?? '';
  };

  const titles: Readonly<Record<Task['kind'], string>> = {
    'student-idle': 'не занимается',
    'outcome-due': 'ждёт итога',
    'return-request': 'просится обратно',
    'enrollment-request': 'просится в поток',
    'study-stalled': 'учёба стоит',
  };

  const waits = (about: Task) => {
    const passed = daysAgo(Date.parse(about.openedAt), school.now, person.timeZone);
    return passed > 0 ? `Ждёт ${days(passed)}` : 'С сегодня';
  };

  let sending = $state(false);
  let failed = $state(false);

  /** Решение без подтверждения; что подтверждают, решает окно карточки. */
  const decide = async (about: Task, decision: Decision) => {
    if (sending) return;
    sending = true;
    const result = await school.decide(about, decision);
    sending = false;
    failed = result !== 'done';
    if (result === 'done') next();
  };

  /** Решённая задача ушла: адрес очереди, а не её. */
  const next = () => {
    failed = false;
    router.to({ screen: 'tasks' }, 'swap');
    scrollTo(0, 0);
  };

  $effect(() => {
    void task?.id;
    failed = false;
  });

  const motion = $derived(prefersReducedMotion.current ? 0 : 260);
</script>

<svelte:head><title>Задачи — Макет школы</title></svelte:head>

{#if task}
  <section
    class="a-hero flex flex-col px-(--page) pt-5 lg:pt-10"
    aria-label="Задача"
  >
    {#if school.decided.length + tasks.length > 1}
      <div class="lg:max-w-2xl">
        <Steps
          total={school.decided.length + tasks.length}
          current={school.decided.length}
        />
      </div>
    {/if}
    <p class="mt-3 min-h-7 text-lg text-muted" role="status">
      {#if last}
        {school.person(last.personId)?.name}: {last.text}
      {:else}
        {tasks.length > 1 ? `${taskCount(tasks.length)}, порядок любой` : 'Одна задача'}
      {/if}
    </p>

    {#key task.id}
      <div class="flex flex-1 flex-col" in:fly={{ x: 40, duration: motion }}>
        <p class="mt-5 text-lg text-muted lg:mt-10">{waits(task)}</p>
        <h1
          class="mt-1 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:mt-2 lg:text-7xl lg:leading-[1.03]"
        >
          {task.assigneeId === person.id && task.kind === 'study-stalled'
            ? 'Учёба стоит'
            : `${nameOf(task)} ${titles[task.kind]}`}
        </h1>

        {#if task.kind === 'student-idle'}
          <TaskIdle {task} {person} {sending} {failed} decide={(decision) => decide(task, decision)} />
        {:else if task.kind === 'outcome-due'}
          <TaskOutcome {task} {person} ondone={next} />
        {:else if task.kind === 'return-request'}
          <TaskReturn
            {task}
            {person}
            {sending}
            {failed}
            ondone={next}
            decide={(decision) => decide(task, decision)}
          />
        {:else if task.kind === 'enrollment-request'}
          <TaskRequest
            {task}
            {sending}
            {failed}
            ondone={next}
            decide={(decision) => decide(task, decision)}
          />
        {:else}
          <TaskStalled {task} />
        {/if}
      </div>
    {/key}
  </section>

  {#if others.length > 0}
    <section class="px-(--page) pt-10 pb-10 lg:pt-24 lg:pb-24" aria-labelledby="then">
      <h2 id="then" class="text-2xl font-semibold tracking-tight">Потом</h2>
      <ul class="mt-2">
        {#each others as other (other.id)}
          <li class="border-b border-line">
            <a
              class="group block py-3.5 text-lg lg:grid lg:grid-cols-[14rem_1fr] lg:py-4 lg:text-xl"
              href={hrefTo({ screen: 'tasks', itemId: other.id })}
            >
              <span
                class="decoration-line decoration-2 underline-offset-4 group-hover:underline lg:order-2"
              >
                <span class="font-semibold">{nameOf(other)}</span>
                {titles[other.kind]}
              </span>
              <span class="block text-muted">{waits(other)}</span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{:else if school.decided.length > 0}
  <section class="a-hero flex flex-col px-(--page) pt-8 lg:pt-16" aria-label="Задачи">
    <h1
      class="text-[2.75rem] leading-[1.05] font-semibold tracking-tight lg:text-8xl"
    >
      Всё разобрано
    </h1>
    <ul class="mt-7 max-w-2xl lg:mt-12">
      {#each school.decided as { personId, text } (personId)}
        <li class="border-b border-line py-3.5 text-lg lg:text-xl">
          <span class="font-semibold">{school.person(personId)?.name}:</span>
          {text}
        </li>
      {/each}
    </ul>
    <div class="a-action">
      <Action class="max-lg:w-full" href={hrefTo({ screen: 'now' })}>К потоку</Action>
    </div>
  </section>
{:else}
  <section class="a-hero flex flex-col px-(--page) pt-8 lg:pt-16" aria-label="Задачи">
    <h1
      class="text-[2.75rem] leading-[1.05] font-semibold tracking-tight lg:text-8xl"
    >
      Задач нет
    </h1>
    <p class="mt-4 max-w-2xl text-xl lg:mt-8 lg:text-2xl">
      {school.recordOf(person.id)
        ? 'От тебя никто ничего не ждёт. Появится дело — оно встанет здесь, а пока можно учиться.'
        : 'От тебя никто ничего не ждёт. Появится дело — оно встанет здесь.'}
    </p>
    <div class="a-action">
      <Action class="max-lg:w-full" href={hrefTo({ screen: 'now' })}>
        {school.recordOf(person.id) ? 'К учёбе' : 'На «Сейчас»'}
      </Action>
    </div>
  </section>
{/if}
