<script lang="ts">
  /** Урок целиком на одной странице: шаги — остановки на той же дороге. */
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import Check from '@lucide/svelte/icons/check';
  import { onMount, tick, untrack } from 'svelte';
  import type { Lesson } from '../../data/mock.types.ts';
  import { progressOf, sessionFacts } from '../shared/facts.ts';
  import Markdown from '../shared/Markdown.svelte';
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockTime, dayWords } from '../shared/time.ts';
  import { inMinutes, minutes, shortDuration, steps as stepsWord, unbroken } from '../shared/words.ts';
  import Frame from './Frame.svelte';
  import HereSign from './HereSign.svelte';
  import { lessonPlace } from './road.ts';
  import { calm, desk } from './screen.svelte.ts';
  import SessionPanel from './SessionPanel.svelte';
  import { lessonPart, placePart, projectPart, type Viewer } from './viewer.ts';

  const { route, viewer, timeZone }: { route: Route; viewer: Viewer; timeZone: string } = $props();

  const record = $derived(viewer.kind === 'student' ? viewer.record : null);
  const asked = $derived(route.stepId ?? route.itemId ?? record?.currentStepId ?? null);
  const module = $derived(
    school.modules.find((candidate) => lessonPlace(candidate, asked) !== null) ?? null,
  );
  const place = $derived(module ? lessonPlace(module, asked) : null);
  const lesson = $derived(place?.lesson ?? null);

  /** Чужой модуль открыт почитать: отметок в нём нет. */
  const isOwn = $derived(record !== null && module !== null && school.moduleOf(record) === module);
  const progress = $derived(
    record && module && isOwn ? progressOf(module, record.currentStepId) : null,
  );
  const study = $derived(record && isOwn ? school.studyOf(record) : null);
  const inSession = $derived(study?.kind === 'in-session');
  const facts = $derived(
    study?.kind === 'in-session' ? sessionFacts(study.session, school.now) : null,
  );

  const currentId = $derived(progress?.current?.step.id ?? null);
  const passed = $derived(
    new Set(progress?.steps.slice(0, progress.stepsDone).map(({ step }) => step.id)),
  );
  const passedAt = $derived(
    new Map(record?.sessions.flatMap(({ completed }) => completed.map(({ stepId, at }) => [stepId, at]))),
  );
  const holdsCurrent = $derived(lesson?.steps.some(({ id }) => id === currentId) ?? false);
  const allPassed = $derived(lesson !== null && isOwn && lesson.steps.every(({ id }) => passed.has(id)));
  const hasText = $derived(lesson?.steps.some(({ content }) => content !== null) ?? false);

  let saving = $state(false);
  let failed = $state(false);

  const reveal = (id: string, focus: boolean) => {
    const node = document.getElementById(id);
    if (!node) return;
    node.scrollIntoView({ behavior: calm.current ? 'auto' : 'smooth', block: 'start' });
    if (focus) node.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };
  const complete = async () => {
    if (!record || saving) return;
    saving = true;
    failed = false;
    const result = await school.completeStep(record);
    saving = false;
    if (result === 'not-recorded') {
      failed = true;
      return;
    }
    await tick();
    const next = record && school.record(record.id)?.currentStepId;
    const stays = lesson?.steps.some(({ id }) => id === next);
    reveal(stays && next ? `step-${next}` : 'lesson-end', true);
  };
  const finish = () => {
    if (!record) return;
    school.finish(record);
    router.to({ screen: 'summary' }, 'open');
  };
  const start = () => {
    if (record) school.start(record);
  };

  /** Адрес держит урок: последний шаг пройден — страница остаётся на нём. */
  onMount(() => {
    if (route.screen === 'lesson' && !route.stepId && asked)
      router.to({ screen: 'lesson', stepId: asked }, 'swap');
  });
  /** Открыли урок посередине — показываем шаг, на котором остановились. */
  $effect(() => {
    const id = lesson?.id;
    if (!id) return;
    untrack(() => {
      const first = lesson?.steps[0]?.id;
      if (router.scroll > 0 || !currentId || !holdsCurrent || currentId === first) return;
      if (asked !== currentId) return;
      tick().then(() => document.getElementById(`step-${currentId}`)?.scrollIntoView({ block: 'start' }));
    });
  });

  const hrefOf = (to: Lesson) => hrefTo(lessonPart(viewer, to));
  const previous = $derived.by(() => {
    if (!module || !place || place.index === 0) return null;
    return module.projects.flatMap(({ lessons }) => lessons)[place.index - 1] ?? null;
  });
</script>

{#snippet panel()}
  {#if record && study && lesson && isOwn}
    <SessionPanel
      {record}
      {study}
      {lesson}
      currentStepId={currentId}
      {passed}
      {timeZone}
      onjump={(id) => reveal(`step-${id}`, true)}
      onfinish={finish}
    />
  {/if}
{/snippet}

{#if !desk.current}
  <div class="bar">
    <a class="back" href={hrefTo(place ? projectPart(viewer, place.project.id) : placePart('course', viewer))} aria-label="К дороге"
      onclick={(event) => { if (isOwn && holdsCurrent) { event.preventDefault(); router.to({ screen: 'now' }, 'open'); } }}>
      <ArrowLeft aria-hidden="true" /> Дорога
    </a>
    {#if facts}
      <p class="run">
        <span class="sr-only">Занятие идёт</span>
        {shortDuration(facts.minutes)}<span aria-hidden="true">,</span>
        {stepsWord(facts.stepsDone)}
      </p>
      <button class="end" onclick={finish}>Завершить</button>
    {:else if place}
      <p class="run">Урок {place.lessonInProject} из {place.project.lessons.length}</p>
      <span class="end"></span>
    {/if}
    {#if record && study?.kind === 'in-session' && study.closingSoon}
      <section class="reminder" role="alert">
        <p>Занятие закроется {inMinutes(study.minutesLeft)} без действий. Ещё занимаешься?</p>
        <button class="b-btn b-btn-main" onclick={() => school.keepGoing(record)}>Продолжаю</button>
      </section>
    {/if}
  </div>
{/if}

<Frame aside={desk.current && isOwn ? panel : undefined} asideLabel="Занятие" paper>
  {#if lesson && place && module}
    <article class="lesson">
      <header>
        <p class="crumb">
          <a href={hrefTo(projectPart(viewer, place.project.id))}>Проект {place.projectNumber}</a>,
          урок {place.lessonInProject} из {place.project.lessons.length}
        </p>
        <h1 class="b-title" tabindex="-1" data-focus>{unbroken(lesson.title)}</h1>
        <p class="mt-1 text-muted">
          {stepsWord(lesson.steps.length)}, примерно {minutes(lesson.estimatedMinutes)}
        </p>
      </header>

      {#if record && isOwn && !desk.current && !inSession && holdsCurrent}
        <div class="mt-4"><HereSign {record} {timeZone} onLesson /></div>
      {/if}
      {#if !hasText}
        <p class="absent">Текст этого урока в макет не взят — только названия шагов.</p>
      {/if}

      <ol class={['steps', { plain: !isOwn, bare: !hasText }]}>
        {#each lesson.steps as step, index (step.id)}
          {const state = $derived(passed.has(step.id) ? 'done' : step.id === currentId ? 'here' : 'ahead')}
          {const at = $derived(passedAt.get(step.id))}
          <li id="step-{step.id}" class={[state, { live: inSession && state === 'here' }]}>
            <h2 class="b-h2" tabindex="-1">
              {index + 1}. {unbroken(step.title)}
            </h2>
            {#if isOwn && state === 'done'}
              <p class="passed">
                <Check aria-hidden="true" />
                Пройден{at
                  ? ` ${dayWords(Date.parse(at), school.now, timeZone)} в ${clockTime(Date.parse(at), timeZone)}`
                  : ''}
              </p>
            {/if}
            {#if step.content !== null}
              <div class="content"><Markdown source={step.content} /></div>
            {/if}
            {#if isOwn && state === 'here'}
              <div class="act">
                {#if inSession}
                  <button class="b-btn b-btn-main" disabled={saving} onclick={complete}>
                    <Check aria-hidden="true" /> Выполнено
                  </button>
                  {#if failed}
                    <p role="alert" class="text-stop-text font-semibold">Не записано, попробуй ещё раз</p>
                  {/if}
                {:else if study?.kind === 'ready' || study?.kind === 'paused'}
                  <button class="b-btn b-btn-line text-here-text" onclick={start}>Начать занятие</button>
                  <p class="text-muted">
                    {study.kind === 'paused'
                      ? 'Начнёшь занятие, и пауза закончится.'
                      : 'Шаги отмечаются на занятии.'}
                  </p>
                {/if}
              </div>
            {/if}
          </li>
        {/each}
      </ol>

      <footer id="lesson-end">
        {#if allPassed}
          <h2 class="b-h2" tabindex="-1">Урок пройден</h2>
        {/if}
        {#if place.next}
          <a class={['next', { strong: allPassed }]} href={hrefOf(place.next.lesson)}>
            <span>
              <span class="next-label">
                {place.next.project === place.project ? 'Следующий урок' : 'Дальше новый проект'}
              </span>
              <span class="next-title">{unbroken(place.next.lesson.title)}</span>
            </span>
            <ArrowRight class="flex-none" aria-hidden="true" />
          </a>
        {:else if allPassed}
          <p class="mt-1">Это был последний урок модуля. Итог поставит ментор.</p>
        {/if}
        {#if allPassed && inSession}
          <button class="b-btn b-btn-line mt-3" onclick={finish}>Завершить</button>
        {/if}
        {#if !isOwn && previous}
          <a class="b-link mt-2" href={hrefOf(previous)}>
            <ArrowLeft aria-hidden="true" /> {unbroken(previous.title)}
          </a>
        {/if}
      </footer>
    </article>
  {:else}
    <h1 class="b-title" tabindex="-1" data-focus>Такого урока нет</h1>
    <a class="b-link" href={hrefTo({ screen: 'now' })}>К дороге</a>
  {/if}
</Frame>

<style>
  .lesson {
    --page: 1rem;
    max-width: 42rem;
  }

  .crumb {
    color: var(--muted);
    font-weight: 600;

    & a {
      display: inline-block;
      padding-block: 0.625rem;
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .absent {
    margin-top: 1rem;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    background: var(--surface);
  }

  /* --- Шаги на дороге --- */

  .steps {
    margin-top: 1.5rem;
  }

  .steps > li {
    position: relative;
    padding: 0 0 2.25rem 1.875rem;
    scroll-margin-top: 4.25rem;
  }

  .steps > li::before {
    position: absolute;
    top: 0.75rem;
    bottom: -0.75rem;
    left: 0.25rem;
    width: 0.625rem;
    background: var(--road);
    content: '';
  }

  .steps > li:first-child::before {
    top: 0.4375rem;
    border-radius: 0.3125rem 0.3125rem 0 0;
  }

  .steps > li:last-child::before {
    bottom: 0.75rem;
    border-radius: 0 0 0.3125rem 0.3125rem;
  }

  .steps > li.done::before {
    background: var(--done);
  }

  .steps > li::after {
    position: absolute;
    top: 0.8125rem;
    left: 0.5625rem;
    width: 0.375rem;
    height: 0.375rem;
    border-radius: 50%;
    background: var(--stop-ahead);
    transform: translate(-50%, -50%);
    content: '';
  }

  .steps > li.done::after {
    background: var(--sheet);
  }

  .steps:not(.plain) > li.here::after {
    width: 1.1875rem;
    height: 1.1875rem;
    border: 0.1875rem solid var(--sheet);
    background: var(--here);
    box-shadow: 0 0 0 0.15625rem var(--here);
  }

  .steps h2:focus-visible,
  footer h2:focus-visible {
    outline: none;
  }

  .bare > li {
    padding-bottom: 1rem;
  }

  .content {
    margin-top: 0.75rem;
  }

  .passed {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    margin-top: 0.125rem;
    color: var(--done-ink);
    font-weight: 650;

    & :global(svg) {
      width: 1.125rem;
      height: 1.125rem;
    }
  }

  .act {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    margin-top: 1.25rem;
  }

  .act .b-btn {
    min-width: 11rem;
    min-height: 3.125rem;
  }

  footer {
    scroll-margin-top: 4.25rem;
  }

  .next {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-height: 4rem;
    margin-top: 0.5rem;
    padding: 0.75rem 1rem;
    border-radius: 0.75rem;
    background: var(--surface);

    &:hover .next-title {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .strong {
    background: var(--here);
    color: var(--here-ink);
  }

  .next-label {
    display: block;
    font-size: 1rem;
  }

  .next-title {
    display: block;
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 700;
    line-height: 1.2;
  }

  /* --- Телефон: занятие сверху и всегда на виду --- */

  .bar {
    display: grid;
    position: sticky;
    z-index: 20;
    top: 0;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    border-bottom: 0.25rem solid var(--road);
    background: var(--sheet);
    font-weight: 600;
  }

  .back,
  .end {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-height: 3rem;
    padding-inline: 1rem;
    color: var(--here-text);
  }

  .back :global(svg) {
    width: 1.25rem;
    height: 1.25rem;
  }

  .end {
    justify-content: flex-end;
  }

  .run {
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    white-space: nowrap;
  }

  .reminder {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    gap: 0.875rem;
    padding: 0.75rem 1rem;
    background: var(--wait);
    color: var(--here-ink);
    line-height: 1.3;

    & .b-btn {
      flex: none;
      background: var(--here-ink);
      color: oklch(0.27 0.06 70);
    }
  }

  @media (width >= 64rem) {
    .steps > li {
      padding-left: 2.5rem;
      scroll-margin-top: calc(var(--mock-sticky) + 1.5rem);
    }

    .steps > li .b-h2 {
      font-size: 1.4375rem;
    }

    footer {
      padding-left: 2.5rem;
    }
  }
</style>
