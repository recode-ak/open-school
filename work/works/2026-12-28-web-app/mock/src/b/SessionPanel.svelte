<script lang="ts">
  /** Занятие в правой колонке: сколько идёт, какие шаги, чем кончить. */
  import type { Lesson, StudentRecord } from '../../data/mock.types.ts';
  import { sessionFacts, type Study } from '../shared/facts.ts';
  import { clockTime } from '../shared/time.ts';
  import { duration, inMinutes, steps as stepsWord, unbroken } from '../shared/words.ts';
  import { school } from '../shared/school.svelte.ts';
  import HereSign from './HereSign.svelte';

  const {
    record,
    study,
    lesson,
    currentStepId,
    passed,
    timeZone,
    onjump,
    onfinish,
  }: {
    record: StudentRecord;
    study: Study;
    lesson: Lesson;
    currentStepId: string | null;
    passed: ReadonlySet<string>;
    timeZone: string;
    onjump: (stepId: string) => void;
    onfinish: () => void;
  } = $props();

  const facts = $derived(
    study.kind === 'in-session' ? sessionFacts(study.session, school.now) : null,
  );
</script>

{#if study.kind === 'in-session' && facts}
  {#if study.closingSoon}
    <section class="b-sign reminder" role="alert">
      <p class="strong">
        Занятие закроется {inMinutes(study.minutesLeft)} без действий. Ещё занимаешься?
      </p>
      <button class="b-btn b-btn-main" onclick={() => school.keepGoing(record)}>Продолжаю</button>
    </section>
  {/if}
  <h2 class="b-h2">Занятие идёт</h2>
  <p class="time">{duration(facts.minutes)}</p>
  <p class="text-muted">
    С {clockTime(facts.startedAt, timeZone)}. {facts.stepsDone > 0
      ? `Пройдено: ${stepsWord(facts.stepsDone)}.`
      : 'Отмечай шаги по мере прохождения.'}
  </p>
{:else if currentStepId && lesson.steps.some(({ id }) => id === currentStepId)}
  <HereSign {record} {timeZone} onLesson />
{/if}

<h3>Шаги урока</h3>
<ol>
  {#each lesson.steps as step, index (step.id)}
    {const state = $derived(passed.has(step.id) ? 'done' : step.id === currentStepId ? 'here' : 'ahead')}
    <li class={state}>
      <a
        href="#step"
        onclick={(event) => {
          event.preventDefault();
          onjump(step.id);
        }}
      >
        {index + 1}. {unbroken(step.title)}
        <span class="sr-only">{state === 'done' ? ', пройден' : state === 'here' ? ', ты здесь' : ''}</span>
      </a>
    </li>
  {/each}
</ol>

{#if study.kind === 'in-session'}
  <button class="b-btn b-btn-line finish" onclick={onfinish}>Завершить</button>
  <p class="mt-2 text-muted">Час без действий — и занятие закроется само. Его ещё три часа можно вернуть.</p>
{/if}

<style>
  .reminder {
    --sign: var(--wait);

    margin-bottom: 1.25rem;

    & .b-btn {
      width: 100%;
      margin-top: 0.75rem;
    }
  }

  .strong {
    font-weight: 650;
    line-height: 1.35;
  }

  .time {
    margin-top: 0.125rem;
    font-family: var(--font-sign);
    font-size: 2rem;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.15;
  }

  h3 {
    margin-top: 1.25rem;
    margin-bottom: 0.25rem;
    font-weight: 700;
  }

  .finish {
    width: 100%;
    margin-top: 1.25rem;
  }

  li {
    position: relative;
    padding-left: 1.75rem;

    &::before {
      position: absolute;
      inset: 0 auto 0 0.4375rem;
      width: 0.5rem;
      background: var(--road);
      content: '';
    }

    &:first-child::before {
      border-radius: 0.25rem 0.25rem 0 0;
    }

    &:last-child::before {
      border-radius: 0 0 0.25rem 0.25rem;
    }

    &::after {
      position: absolute;
      top: 50%;
      left: 0.6875rem;
      width: 0.3125rem;
      height: 0.3125rem;
      border-radius: 50%;
      background: var(--stop-ahead);
      transform: translate(-50%, -50%);
      content: '';
    }
  }

  .done::before {
    background: var(--done);
  }

  .done::after {
    background: var(--sheet);
  }

  .here::after {
    width: 0.9375rem;
    height: 0.9375rem;
    border: 0.1875rem solid var(--sheet);
    background: var(--here);
    box-shadow: 0 0 0 0.125rem var(--here);
  }

  a {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    padding-block: 0.25rem;
    font-size: 1rem;
    line-height: 1.25;

    &:hover {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .here a {
    font-weight: 700;
  }
</style>
