<script lang="ts">
  /** Знак «ты здесь»: что с учёбой и что можно сделать с этого места. */
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import type { StudentRecord } from '../../data/mock.types.ts';
  import { lastSession, progressOf, sessionFacts } from '../shared/facts.ts';
  import { pauseOffer } from '../shared/pause.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockRange, clockTime, dayTitle, dayWords } from '../shared/time.ts';
  import { days, duration, minutes, steps, unbroken } from '../shared/words.ts';
  import { lessonPlace } from './road.ts';

  const {
    record,
    timeZone,
    summary = false,
    onLesson = false,
  }: {
    record: StudentRecord;
    timeZone: string;
    /** Занятие только что завершено: на том же месте — итог. */
    summary?: boolean;
    /** Знак стоит в самом уроке: какой это урок, уже видно. */
    onLesson?: boolean;
  } = $props();

  const module = $derived(school.moduleOf(record));
  const progress = $derived(progressOf(module, record.currentStepId));
  const place = $derived(lessonPlace(module, record.currentStepId));
  const study = $derived(school.studyOf(record));
  const stream = $derived(school.streamOf(record));
  const offer = $derived(pauseOffer(record, stream.idleTermDays, school.now, timeZone));
  const session = $derived(lastSession(record));
  const facts = $derived(session ? sessionFacts(session, school.now) : null);
  /** Уроки, законченные в этом занятии. */
  const finishedLessons = $derived.by(() => {
    const done = new Set(session?.completed.map(({ stepId }) => stepId));
    return progress.steps.filter(
      ({ step, stepNumber, lesson }) => done.has(step.id) && stepNumber === lesson.steps.length,
    );
  });

  const openLesson = () =>
    router.to({ screen: 'lesson', stepId: record.currentStepId }, onLesson ? 'swap' : 'open');
  const start = () => {
    school.start(record);
    openLesson();
  };
  const bring = () => {
    school.returnTo(record);
    openLesson();
  };
</script>

{#snippet where()}
  {#if place && progress.current}
    <p class="lead">
      Ты здесь: урок {place.lessonInProject} из {place.project.lessons.length}
    </p>
    <p class="title">{unbroken(place.lesson.title)}</p>
  {/if}
{/snippet}

<section class={['b-sign', study.kind, { summary }]} tabindex="-1" aria-label={summary ? 'Итог занятия' : 'Ты здесь'}>
  {#if summary && session && facts}
    <p class="lead">
      Занятие {clockRange(facts.startedAt, facts.endedAt, timeZone)}, {duration(facts.minutes)}
    </p>
    <p class="title">
      {facts.stepsDone > 0 ? `Пройдено: ${steps(facts.stepsDone)}` : 'Занятие записано, новых шагов нет'}
    </p>
    {#each finishedLessons as { lesson } (lesson.id)}
      <p class="text">Урок пройден: {unbroken(lesson.title)}</p>
    {/each}
    {#if place && progress.current}
      <p class="text">
        Дальше: урок {place.lessonInProject}, шаг {progress.current.stepNumber}.
        {unbroken(progress.current.step.title)}
      </p>
    {:else}
      <p class="text">Программа пройдена. Итог поставит ментор.</p>
    {/if}
    <div class="actions">
      <a class="b-btn b-btn-main" href={hrefTo({ screen: 'now' })}>Понятно</a>
      <a class="b-link" href={hrefTo({ screen: 'stream' })}>Мои занятия</a>
    </div>
  {:else if study.kind === 'finished'}
    <p class="title">Программа пройдена</p>
    <p class="text">
      {school.person(stream.mentorId)?.name} поставит итог, ты получишь сообщение.
    </p>
  {:else if study.kind === 'returnable'}
    <p class="title">Занятие закрылось: час без действий</p>
    <p class="text">
      Верни занятие до {clockTime(study.until, timeZone)}: перерыв войдёт в него. Начнёшь новое — это
      вернуть уже не получится.
    </p>
    <div class="actions">
      <button class="b-btn b-btn-main" onclick={bring}>Вернуть занятие</button>
      <button class="b-btn b-btn-line" onclick={start}>Начать новое</button>
    </div>
  {:else if study.kind === 'paused'}
    <p class="title">Пауза по {dayTitle(study.pause.lastDay)}</p>
    <p class="text">
      Начнёшь занятие, и пауза закончится. Дней паузы осталось {offer.left} из {offer.total}.
    </p>
    <div class="actions">
      <button class="b-btn b-btn-main" onclick={start}>Начать занятие</button>
      {#if offer.kind === 'extend' && !onLesson}
        <a class="b-btn b-btn-line" href={hrefTo({ screen: 'pause' })}>Продлить паузу</a>
      {/if}
    </div>
  {:else if study.kind === 'in-session'}
    {@render where()}
    <p class="text">
      Занятие идёт: {duration(facts?.minutes ?? 0)}{facts?.stepsDone ? `, пройдено ${steps(facts.stepsDone)}` : ''}.
    </p>
    <div class="actions">
      <button class="b-btn b-btn-main" onclick={openLesson}>
        Продолжить занятие <ArrowRight aria-hidden="true" />
      </button>
    </div>
  {:else}
    {#if !onLesson}{@render where()}{/if}
    <p class="text">
      {#if progress.current && progress.current.stepNumber > 1}
        Шаг {progress.current.stepNumber} из {progress.current.lesson.steps.length}: {unbroken(
          progress.current.step.title,
        )}.
      {:else if place}
        {steps(place.lesson.steps.length)}, примерно {minutes(place.lesson.estimatedMinutes)}.
      {/if}
      {#if study.last}
        Прошлое занятие {dayWords(Date.parse(study.last.startedAt), school.now, timeZone)}.
      {:else}
        Это будет первое занятие.
      {/if}
    </p>
    <div class="actions">
      <button class="b-btn b-btn-main" onclick={start}>Начать занятие</button>
    </div>
  {/if}
</section>

{#if study.kind === 'paused' && offer.kind === 'none' && !onLesson}
  <p class="mt-2 text-muted">Все {days(offer.total)} паузы за этот поток взяты.</p>
{/if}

<style>
  .returnable {
    --sign: var(--wait);
  }

  .paused {
    --sign: var(--rest);
  }

  .finished,
  .summary {
    --sign: var(--done-sign, oklch(0.46 0.105 157));
  }

  .lead {
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.25;
  }

  .title {
    font-family: var(--font-sign);
    font-size: 1.4375rem;
    font-weight: 750;
    line-height: 1.15;
    text-wrap: balance;
  }

  .lead + .title {
    margin-top: 0.125rem;
  }

  .text {
    margin-top: 0.4375rem;
    line-height: 1.35;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.625rem 1rem;
    margin-top: 0.9375rem;
  }

  @media (width < 40rem) {
    .actions .b-btn {
      flex: 1 1 auto;
    }
  }
</style>
