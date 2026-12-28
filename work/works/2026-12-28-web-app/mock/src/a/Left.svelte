<script lang="ts">
  /** «Сейчас» ушедшего: что осталось, как вернуться и что ответил ментор. */
  import type { Person, StudentRecord } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import {
    farewell,
    leavesGroup,
    leftTitle,
    returnTerms,
    reviewsLine,
    wayBack,
  } from '../shared/leavingWords.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockTime, dayWords } from '../shared/time.ts';
  import { lessons } from '../shared/words.ts';
  import Choice from './Choice.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const { person, record }: { person: Person; record: StudentRecord } = $props();

  const stream = $derived(school.streamOf(record));
  const mentor = $derived(school.person(stream.mentorId));
  const back = $derived(school.returnOf(record));
  const fresh = $derived(school.leftToday(record));
  const progress = $derived(progressOf(school.moduleOf(record), record.currentStepId));
  const reviews = $derived(school.reviewsUntil(record));
  /** Новость дня ухода; после просьбы и ответа важнее они. */
  const showsGroup = $derived(
    fresh &&
      (back.kind === 'can-ask' || back.kind === 'enroll-again') &&
      !school.inStudentGroup(person.id),
  );
  /** До начала потока проходить было нечего. */
  const studied = $derived(back.kind !== 'enroll-again');

  const when = (at: number) =>
    `${dayWords(at, school.now, person.timeZone)}, ${clockTime(at, person.timeZone)}`;

  let state = $state<'idle' | 'sending' | 'not-recorded'>('idle');

  const ask = async () => {
    if (state === 'sending') return;
    state = 'sending';
    const result = await school.askBack(record);
    state = result === 'done' ? 'idle' : 'not-recorded';
    if (result === 'done') scrollTo(0, 0);
  };
</script>

<svelte:head><title>Сейчас — Макет школы</title></svelte:head>

{#snippet title(text: string)}
  <h1
    class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:mt-4 lg:max-w-4xl lg:text-7xl lg:leading-[1.03]"
  >
    {text}
  </h1>
{/snippet}

{#snippet askButton(text: string)}
  {#if state === 'not-recorded'}
    <div class="basis-full"><NotRecorded /></div>
  {/if}
  <Choice class="max-lg:w-full" busy={state === 'sending'} onclick={ask}>{text}</Choice>
  <p class="basis-full text-lg text-muted lg:max-w-2xl">{returnTerms}</p>
{/snippet}

<section class="a-hero flex flex-col px-(--page) pt-8 lg:pt-16" aria-label="Что сейчас">
  <p class="text-lg text-muted">{stream.title}</p>
  <div class="contents" role="status">
    {#if back.kind === 'asked'}
      {@render title(`Просьба у\u00a0ментора: ответит ${mentor?.name}`)}
      <p class="mt-4 max-w-2xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
        Примет — продолжишь с того же шага, прогресс сохранён. Ответ придёт в Telegram.
      </p>
    {:else if back.kind === 'refused'}
      {@render title('Ментор не принял просьбу')}
      <figure class="mt-5 max-w-3xl lg:mt-8">
        <blockquote class="text-xl leading-relaxed lg:text-2xl">«{back.reason}»</blockquote>
        <figcaption class="mt-2 text-lg text-muted">
          {mentor?.name}, {when(back.at)}
        </figcaption>
      </figure>
    {:else}
      {@render title(leftTitle(record.left?.cause ?? 'voluntary'))}
      <p class="mt-4 max-w-2xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
        {farewell(back, fresh)}
        {wayBack(back)}
      </p>
    {/if}
  </div>

  <div class="a-action">
    {#if back.kind === 'asked'}
      <Choice
        class="max-lg:w-full"
        href={hrefTo({ screen: 'telegram', itemId: stream.mentorId })}
        aria-label="Написать ментору">Написать</Choice
      >
    {:else if back.kind === 'can-ask'}
      {@render askButton('Попроситься обратно')}
    {:else if back.kind === 'refused'}
      {@render askButton('Попроситься снова')}
    {:else if back.kind === 'enroll-again'}
      <Choice class="max-lg:w-full" href={hrefTo({ screen: 'enroll', itemId: stream.id })}>
        Записаться снова
      </Choice>
    {:else}
      <Choice class="max-lg:w-full" href={hrefTo({ screen: 'school' })}>
        Открыть курс
      </Choice>
    {/if}
  </div>
</section>

<section class="px-(--page) pt-10 pb-10 lg:pt-24 lg:pb-24" aria-labelledby="rest">
  <h2 id="rest" class="text-2xl font-semibold tracking-tight">
    Что дальше
  </h2>
  <dl class="a-facts mt-2">
    {#if back.kind === 'asked'}
      <div>
        <dt>Просьба отправлена</dt>
        <dd>{when(back.at)}</dd>
      </div>
      <div>
        <dt>Если откажет</dt>
        <dd>Напишет причину, попроситься можно снова</dd>
      </div>
    {/if}
    {#if studied}
      <div>
        <dt>Прогресс</dt>
        <dd>
          Пройдено {lessons(progress.lessonsDone)} из {progress.lessonsTotal}
          {#if progress.current}
            <span class="text-muted">
              Остановка: {progress.current.lesson.title}, шаг {progress.current.stepNumber} из
              {progress.current.lesson.steps.length}
            </span>
          {/if}
        </dd>
      </div>
    {/if}
    {#if showsGroup}
      <div>
        <dt>Группа в Telegram</dt>
        <dd>{leavesGroup}</dd>
      </div>
    {/if}
    {#if studied && reviews}
      <div>
        <dt>Отзывы</dt>
        <dd>{reviewsLine(reviews)}</dd>
      </div>
    {/if}
  </dl>
  <div class="mt-2 -ml-3 flex flex-wrap gap-x-4">
    {#if studied}
      <a class="a-quiet" href={hrefTo({ screen: 'progress' })}>Мой прогресс</a>
    {/if}
    {#if back.kind !== 'closed'}
      <a class="a-quiet" href={hrefTo({ screen: 'school' })}>Открыть курс</a>
    {/if}
  </div>
</section>
