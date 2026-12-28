<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import PanelLeft from '@lucide/svelte/icons/panel-left';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { prefersReducedMotion } from 'svelte/motion';
  import { fly } from 'svelte/transition';
  import type { StudentRecord } from '../../data/mock.types.ts';
  import { type PlacedStep, progressOf, sessionFacts } from '../shared/facts.ts';
  import Markdown from '../shared/Markdown.svelte';
  import { formatRoute, type Route } from '../shared/route.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { clockTime } from '../shared/time.ts';
  import { duration, inMinutes, shortDuration } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Steps from './Steps.svelte';

  const { route, record }: { route: Route; record: StudentRecord } = $props();

  const progress = $derived(progressOf(school.moduleOf(record), record.currentStepId));
  const current = $derived(progress.current);
  const study = $derived(school.studyOf(record));
  const timeZone = $derived(school.person(record.personId)?.timeZone ?? school.timeZone);

  /** Открытый шаг: из адреса или текущий. */
  const shown = $derived(
    progress.steps.find(({ step }) => step.id === route.stepId) ?? current,
  );
  const isCurrent = $derived(shown !== null && shown.index === current?.index);

  const sessionMinutes = $derived(
    study.kind === 'in-session'
      ? sessionFacts(study.session, school.now).minutes
      : null,
  );

  /** Только что пройденный урок или проект — строкой над первым шагом нового. */
  const justPassed = $derived.by(() => {
    if (study.kind !== 'in-session' || !isCurrent || !shown) return null;
    const last = study.session.completed.at(-1);
    const passed = progress.steps.find(({ step }) => step.id === last?.stepId);
    if (!passed || passed.lesson === shown.lesson) return null;
    return passed.project === shown.project
      ? `Урок «${passed.lesson.title}» пройден`
      : `Проект «${passed.project.title}» пройден`;
  });

  let sent = $state<'idle' | 'sending' | 'settling' | 'not-recorded'>('idle');

  const settle = 350;

  const complete = async () => {
    if (sent === 'sending' || sent === 'settling') return;
    sent = 'sending';
    const result = await school.completeStep(record);
    if (result === 'not-recorded') {
      sent = 'not-recorded';
      return;
    }
    // Новый шаг встал под палец: второе нажатие подряд его не отметит.
    sent = 'settling';
    setTimeout(() => {
      if (sent === 'settling') sent = 'idle';
    }, settle);
    if (school.recordOf(record.personId)?.currentStepId === null)
      router.to({ screen: 'summary' }, 'swap');
    else if (route.stepId) router.to({ screen: 'lesson' }, 'swap');
  };

  const read = (step: PlacedStep | undefined) => {
    if (!step) return;
    const stepId = step.index === current?.index ? null : step.step.id;
    router.to({ screen: 'lesson', stepId }, isCurrent ? 'open' : 'swap');
  };

  const finish = () => {
    school.finish(record);
    router.to({ screen: 'summary' }, 'swap');
  };

  const begin = () =>
    study.kind === 'returnable' ? school.returnTo(record) : school.start(record);

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    if (route.program || !isCurrent || study.kind !== 'in-session') return;
    event.preventDefault();
    complete();
  };

  // Шаг въезжает с той стороны, куда идём. Обычная переменная: на неё не смотрят.
  let before = -1;
  let from = $state(40);
  $effect.pre(() => {
    const index = shown?.index ?? 0;
    if (before !== -1 && index !== before) from = index > before ? 40 : -40;
    before = index;
  });

  $effect(() => {
    void shown?.step.id;
    scrollTo(0, 0);
  });

  $effect(() => {
    if (!shown) router.to({ screen: 'summary' }, 'swap');
  });
</script>

<svelte:head>
  <title>{shown?.step.title ?? 'Занятие'} — Макет школы</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

{#if shown}
  <header class="sticky top-(--mock-sticky) z-20 bg-bg">
    <div class="flex h-14 items-center px-2 lg:h-16 lg:px-7">
      <button
        type="button"
        class="flex h-11 items-center gap-2 rounded-lg px-3 font-medium hover:bg-surface"
        onclick={() => router.openProgram()}
      >
        <PanelLeft class="size-6" strokeWidth={1.8} aria-hidden="true" />
        <span class="max-[23rem]:sr-only">Программа</span>
      </button>

      {#if sessionMinutes !== null}
        <p class="ml-auto px-2 whitespace-nowrap text-muted tabular-nums">
          <span class="sr-only">Занятие идёт {duration(sessionMinutes)}</span>
          <span aria-hidden="true">{shortDuration(sessionMinutes)}</span>
        </p>
        <button
          type="button"
          class="h-11 rounded-lg px-3 font-medium hover:bg-surface"
          onclick={finish}>Завершить</button
        >
      {:else}
        <a
          class="ml-auto flex h-11 items-center rounded-lg px-3 font-medium hover:bg-surface"
          href={formatRoute({ ...route, screen: 'now', stepId: null, program: false })}
          >Закрыть</a
        >
      {/if}
    </div>

    <Steps
      thin
      total={shown.lesson.steps.length}
      current={current && current.lesson === shown.lesson
        ? current.stepNumber - 1
        : (current?.index ?? Number.POSITIVE_INFINITY) > shown.index
          ? null
          : -1}
    />

    <div role="status">
      {#if study.kind === 'in-session' && study.closingSoon}
        <div
          class="mt-1 flex items-center gap-3 bg-ink py-1.5 pr-2 pl-(--page) text-bg lg:justify-center"
        >
          <p class="flex-1 py-1 font-medium lg:flex-none">
            Занятие закроется {inMinutes(study.minutesLeft)} без действий. Ещё
            занимаешься?
          </p>
          <button
            type="button"
            class="h-11 rounded-lg px-3 font-semibold underline decoration-2 underline-offset-4 focus-visible:-outline-offset-2 focus-visible:outline-bg"
            onclick={() => school.keepGoing(record)}>Продолжаю</button
          >
        </div>
      {:else if study.kind === 'returnable'}
        <p class="bg-surface px-(--page) py-3 font-medium lg:text-center">
          Занятие закрылось: час без действий. Вернуть можно до {clockTime(
            study.until,
            timeZone,
          )}
        </p>
      {/if}
    </div>
  </header>

  <main
    class="overflow-x-clip px-(--page) pt-7 pb-40 lg:pt-14 lg:pb-48"
    aria-label="Шаг урока"
  >
    {#key shown.step.id}
      <article
        class="mx-auto max-w-[44rem]"
        in:fly={{ x: from, duration: prefersReducedMotion.current ? 0 : 260 }}
      >
        {#if justPassed}
          <p class="mb-7 flex items-start gap-2 font-medium lg:mb-10">
            <Check class="mt-0.5 size-5 shrink-0" strokeWidth={2.6} aria-hidden="true" />
            {justPassed}
          </p>
        {/if}
        <p class="text-muted">
          {shown.lesson.title}<br />
          Шаг {shown.stepNumber} из {shown.lesson.steps.length}{#if !isCurrent},
            {current && shown.index > current.index ? 'ещё впереди' : 'пройден'}
          {/if}
        </p>
        <h1
          class="mt-3 mb-6 text-[1.875rem] leading-[1.15] font-semibold tracking-tight lg:mb-8 lg:text-[2.75rem] lg:leading-[1.1]"
        >
          {shown.step.title}
        </h1>
        {#if shown.step.content !== null}
          <Markdown source={shown.step.content} />
        {:else}
          <p
            class="rounded-xl border-2 border-dashed border-line p-5 font-mono text-sm text-muted"
          >
            Макет: текст этого шага не взят. Отметить его можно.
          </p>
        {/if}
      </article>
    {/key}
  </main>

  <p class="sr-only" aria-live="polite">
    Шаг {shown.stepNumber} из {shown.lesson.steps.length}: {shown.step.title}
  </p>

  <footer
    class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg px-(--page) pt-3"
    style:padding-bottom="calc(env(safe-area-inset-bottom) + 0.75rem)"
  >
    <div class="mx-auto max-w-[44rem]">
      {#if sent === 'not-recorded'}
        <p
          class="flex items-center gap-2 pb-3 font-medium text-alert"
          role="alert"
        >
          <TriangleAlert class="size-5 shrink-0" aria-hidden="true" />
          Не записано, попробуй ещё раз
        </p>
      {/if}
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="arrow"
          aria-label="Предыдущий шаг"
          disabled={shown.index === 0}
          onclick={() => read(progress.steps[shown.index - 1])}
        >
          <ChevronLeft class="size-7" aria-hidden="true" />
        </button>

        {#if !isCurrent}
          <button
            type="button"
            class="h-16 flex-1 rounded-2xl border-2 border-ink px-6 text-xl font-semibold lg:flex-none lg:px-8"
            onclick={() => current && read(current)}>К текущему шагу</button
          >
          <button
            type="button"
            class="arrow"
            aria-label="Следующий шаг"
            disabled={shown.index === progress.stepsTotal - 1}
            onclick={() => read(progress.steps[shown.index + 1])}
          >
            <ChevronRight class="size-7" aria-hidden="true" />
          </button>
        {:else if study.kind === 'in-session'}
          <Action
            class="flex-1 lg:min-w-72 lg:flex-none"
            busy={sent === 'sending'}
            onclick={complete}
          >
            <Check
              class={['size-6', sent === 'sending' && 'opacity-40']}
              strokeWidth={2.6}
              aria-hidden="true"
            />
            Выполнено
          </Action>
          <p class="ml-3 hidden min-w-0 text-muted lg:block">
            <kbd class="font-sans">Ctrl + Enter</kbd>
            {#if progress.following}
              <span class="block truncate">
                Дальше: {progress.following.step.title}
              </span>
            {/if}
          </p>
        {:else}
          <Action class="flex-1 lg:min-w-72 lg:flex-none" onclick={begin}>
            {study.kind === 'returnable' ? 'Вернуть занятие' : 'Начать занятие'}
          </Action>
        {/if}
      </div>
    </div>
  </footer>
{/if}

<style>
  .arrow {
    display: grid;
    flex: none;
    place-items: center;
    width: 3.5rem;
    height: 4rem;
    margin-left: -0.75rem;
    border-radius: 1rem;
  }

  /* На телефоне наведение «залипает» после нажатия. */
  @media (hover: hover) {
    .arrow:hover:not(:disabled) {
      background: var(--surface);
    }
  }

  .arrow:disabled {
    opacity: 0.3;
  }

  .arrow:last-child {
    margin-right: -0.75rem;
    margin-left: 0;
  }
</style>
