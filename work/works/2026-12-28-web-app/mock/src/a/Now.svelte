<script lang="ts">
  import type { Person, StudentRecord } from '../../data/mock.types.ts';
  import { progressOf, sessionFacts } from '../shared/facts.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockRange, clockTime, dayTitle, dayWords } from '../shared/time.ts';
  import { duration, lessons, minutes, steps } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Steps from './Steps.svelte';

  const { person, record }: { person: Person; record: StudentRecord } = $props();

  const module = $derived(school.moduleOf(record));
  const progress = $derived(progressOf(module, record.currentStepId));
  const current = $derived(progress.current);
  const study = $derived(school.studyOf(record));

  const time = (at: number) => clockTime(at, person.timeZone);

  /** Когда занимался в прошлый раз: «вчера, 19:40–20:53, 5 шагов». */
  const lastTime = $derived.by(() => {
    if (study.kind !== 'ready' || !study.last) return null;
    const { startedAt, endedAt, stepsDone } = sessionFacts(study.last, school.now);
    const day = dayWords(startedAt, school.now, person.timeZone);
    const done = stepsDone > 0 ? `, ${steps(stepsDone)}` : '';
    return `${day}, ${clockRange(startedAt, endedAt, person.timeZone)}${done}`;
  });

  const toLesson = () => router.to({ screen: 'lesson' }, 'open');

  const begin = () => {
    school.start(record);
    toLesson();
  };

  const comeBack = () => {
    school.returnTo(record);
    toLesson();
  };

  const finish = () => {
    school.finish(record);
    router.to({ screen: 'summary' }, 'open');
  };
</script>

<svelte:head><title>Сейчас — Макет школы</title></svelte:head>

{#snippet place()}
  {#if current}
    <p class="mt-4 text-xl lg:mt-6 lg:text-2xl">
      Шаг {current.stepNumber} из {current.lesson.steps.length}: {current.step.title}
    </p>
    <div class="mt-6 lg:mt-8 lg:max-w-2xl">
      <Steps
        total={current.lesson.steps.length}
        current={current.stepNumber - 1}
      />
    </div>
  {/if}
{/snippet}

{#snippet title(text: string)}
  <h1
    class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight hyphens-auto lg:mt-4 lg:max-w-4xl lg:text-7xl lg:leading-[1.03]"
  >
    {text}
  </h1>
{/snippet}

<section
  class="hero flex flex-col px-(--page) pt-8 lg:pt-16"
  aria-label="Что сейчас"
>
  {#if study.kind === 'in-session' && current}
    <p class="text-lg text-muted">
      Занятие идёт {duration(sessionFacts(study.session, school.now).minutes)}
    </p>
    {@render title(current.lesson.title)}
    {@render place()}
    <div class="action">
      <Action class="max-lg:w-full" onclick={toLesson}>
        Продолжить занятие
      </Action>
      <button type="button" class="quiet" onclick={finish}>Завершить</button>
    </div>
  {:else if study.kind === 'returnable' && current}
    {const facts = $derived(sessionFacts(study.session, school.now))}
    <p class="text-lg text-muted">
      {current.lesson.title}, шаг {current.stepNumber} из {current.lesson.steps
        .length}
    </p>
    {@render title('Занятие закрылось: час без действий')}
    <p class="mt-4 max-w-2xl text-xl lg:mt-6 lg:text-2xl">
      С {time(facts.startedAt)} до {time(facts.endedAt)} пройдено {steps(
        facts.stepsDone,
      )}, всё записано.
    </p>
    <div class="action">
      <Action class="max-lg:w-full" onclick={comeBack}>Вернуть занятие</Action>
      <button type="button" class="quiet" onclick={begin}>Начать новое</button>
      <p class="basis-full text-muted">
        Верни занятие до {time(study.until)}: перерыв войдёт в него. Начнёшь
        новое — это вернуть уже не получится.
      </p>
    </div>
  {:else if study.kind === 'paused' && current}
    <p class="text-lg text-muted">{current.lesson.title}</p>
    {@render title(`Пауза по ${dayTitle(study.pause.lastDay)}`)}
    {@render place()}
    <div class="action">
      <Action class="max-lg:w-full" onclick={begin}>Начать занятие</Action>
      <p class="basis-full text-muted">Начнёшь занятие, и пауза закончится.</p>
    </div>
  {:else if current}
    {#if lastTime}
      <p class="text-lg text-muted">Прошлое занятие: {lastTime}</p>
    {/if}
    {@render title(current.lesson.title)}
    {@render place()}
    <div class="action">
      <Action class="max-lg:w-full" onclick={begin}>Начать занятие</Action>
    </div>
  {:else}
    <p class="text-lg text-muted">{module.title}</p>
    {@render title('Программа пройдена')}
    <p class="mt-4 text-xl lg:mt-6 lg:text-2xl">
      Итог поставит ментор, придёт сообщение.
    </p>
  {/if}
</section>

{#if current}
  <section class="px-(--page) pt-10 pb-10 lg:pt-24 lg:pb-24" aria-labelledby="then">
    <h2 id="then" class="text-2xl font-semibold tracking-tight">Потом</h2>
    <dl class="then mt-3">
      {#if progress.stepsLeftInLesson > 1}
        <div>
          <dt>В этом уроке</dt>
          <dd>Ещё {steps(progress.stepsLeftInLesson - 1)}</dd>
        </div>
      {/if}
      {#if progress.nextLesson}
        <div>
          <dt>
            {progress.nextLesson.project === current.project
              ? 'Следующий урок'
              : 'Следующий проект'}
          </dt>
          <dd>
            {progress.nextLesson.lesson.title}
            <span class="text-muted">
              около {minutes(progress.nextLesson.lesson.estimatedMinutes)}
            </span>
          </dd>
        </div>
      {/if}
      <div>
        <dt>Модуль</dt>
        <dd>
          {module.title}
          <span class="text-muted">
            пройдено {lessons(progress.lessonsDone)} из {progress.lessonsTotal}
          </span>
        </dd>
      </div>
    </dl>
    <button type="button" class="quiet mt-2 -ml-3" onclick={() => router.openProgram()}>
      Вся программа
    </button>
  </section>
{/if}

<style>
  /* Телефон: главная кнопка — у нижнего края первого экрана, «Потом» выглядывает. */
  @media (width < 64rem) {
    .hero {
      min-height: calc(100svh - 2.75rem - var(--tabs) - 5rem);
    }

    .action {
      margin-top: auto;
      padding-top: 2.5rem;
    }
  }

  .action {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1.25rem;
  }

  @media (width >= 64rem) {
    .action {
      margin-top: 3rem;
    }
  }

  .quiet {
    min-height: 3rem;
    padding-inline: 0.75rem;
    font-size: 1.125rem;
    font-weight: 550;
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-decoration-thickness: 2px;
    text-underline-offset: 0.3em;
  }

  @media (hover: hover) {
    .quiet:hover {
      text-decoration-color: currentColor;
    }
  }

  @media (width < 64rem) {
    .action .quiet {
      width: 100%;
    }
  }

  .then > div {
    padding-block: 0.9rem;
    border-bottom: 1px solid var(--line);
    font-size: 1.125rem;
  }

  .then dt {
    color: var(--muted);
  }

  .then dd > span {
    display: block;
    font-size: 1rem;
  }

  @media (width >= 64rem) {
    .then > div {
      display: grid;
      grid-template-columns: 14rem 1fr;
      padding-block: 1.1rem;
      font-size: 1.25rem;
    }
  }
</style>
