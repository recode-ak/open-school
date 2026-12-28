<script lang="ts">
  import type { Person, StudentRecord } from '../../data/mock.types.ts';
  import { lastSession, progressOf, sessionFacts } from '../shared/facts.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockRange, dayWords } from '../shared/time.ts';
  import { duration, steps } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Steps from './Steps.svelte';

  const { person, record }: { person: Person; record: StudentRecord } = $props();

  const progress = $derived(progressOf(school.moduleOf(record), record.currentStepId));
  const current = $derived(progress.current);
  const session = $derived(lastSession(record));
  const facts = $derived(session && sessionFacts(session, school.now));

  /** Сделанные шаги по урокам, в порядке занятия. */
  const byLesson = $derived(
    Map.groupBy(
      (session?.completed ?? []).flatMap(
        ({ stepId }) => progress.steps.find(({ step }) => step.id === stepId) ?? [],
      ),
      ({ lesson }) => lesson,
    ),
  );
</script>

<svelte:head><title>Итог занятия — Макет школы</title></svelte:head>

<main class="mx-auto max-w-5xl px-(--page) pt-8 pb-44 lg:pt-20 lg:pb-24">
  {#if session && facts}
    <p class="text-lg text-muted">
      Занятие {dayWords(facts.startedAt, school.now, person.timeZone)},
      {clockRange(facts.startedAt, facts.endedAt, person.timeZone)}
    </p>
    <h1
      class="mt-3 text-[2.75rem] leading-[1.05] font-semibold tracking-tight lg:mt-4 lg:text-8xl"
    >
      {#if facts.stepsDone > 0}
        {steps(facts.stepsDone)}<br />за {duration(facts.minutes)}
      {:else}
        Пройденных шагов нет
      {/if}
    </h1>
  {/if}

  <div class="mt-10 grid gap-10 lg:mt-20 lg:grid-cols-2 lg:gap-20">
    <section aria-labelledby="stopped">
      <h2 id="stopped" class="text-lg text-muted">Дальше</h2>
      {#if current}
        <p class="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
          {current.lesson.title}
        </p>
        <p class="mt-2 mb-5 text-lg">
          Шаг {current.stepNumber} из {current.lesson.steps.length}: {current.step
            .title}
        </p>
        <Steps
          total={current.lesson.steps.length}
          current={current.stepNumber - 1}
        />
      {:else}
        <p class="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
          Программа пройдена
        </p>
        <p class="mt-2 text-lg">Итог поставит ментор, придёт сообщение.</p>
      {/if}
    </section>

    {#if byLesson.size > 0}
      <section aria-labelledby="done">
        <h2 id="done" class="text-lg text-muted">Сделано</h2>
        {#each byLesson as [lesson, placed] (lesson.id)}
          <h3 class="mt-2 text-lg font-semibold not-first-of-type:mt-6">
            {lesson.title}
          </h3>
          <ul class="mt-1">
            {#each placed as { step } (step.id)}
              <li class="py-1 text-lg">{step.title}</li>
            {/each}
          </ul>
        {/each}
      </section>
    {/if}
  </div>

  <div
    class="border-line max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:bg-bg max-lg:px-(--page) max-lg:pt-3 max-lg:pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:mt-20"
  >
    <Action
      class="max-lg:w-full lg:min-w-72"
      onclick={() => router.to({ screen: 'now' }, 'open')}>Готово</Action
    >
  </div>
</main>
