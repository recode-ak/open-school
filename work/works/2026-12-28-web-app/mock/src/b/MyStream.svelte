<script lang="ts">
  /** Мой поток: с кем иду, как занимался, сколько дней паузы. */
  import type { StudentRecord } from '../../data/mock.types.ts';
  import { sessionFacts } from '../shared/facts.ts';
  import { feedOf } from '../shared/feed.ts';
  import { studyDays } from '../shared/days.ts';
  import { pauseOffer } from '../shared/pause.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { clockRange, dayTitle, weekday } from '../shared/time.ts';
  import { days as daysWord, duration, steps as stepsWord, unbroken } from '../shared/words.ts';
  import { wide } from './screen.svelte.ts';
  import DayDots from './DayDots.svelte';
  import Frame from './Frame.svelte';
  import StateSign from './StateSign.svelte';
  import { toneOf } from './tone.ts';
  import { ALL_STREAMS } from './viewer.ts';

  const { record, timeZone }: { record: StudentRecord; timeZone: string } = $props();

  const WEEKS = 4;
  const stream = $derived(school.streamOf(record));
  const module = $derived(school.moduleOf(record));
  const mentor = $derived(school.person(stream.mentorId));
  /** Ушёл: занятия остались, группы и паузы уже нет. */
  const back = $derived(record.left ? school.returnOf(record) : null);
  const captain = $derived(
    !back && stream.captainId && stream.captainId !== record.personId ? school.person(stream.captainId) : null,
  );
  const sign = $derived(signOf(record));
  const offer = $derived(pauseOffer(record, stream.idleTermDays, school.now, timeZone));
  const feed = $derived(feedOf(record, module, timeZone));
  /** Недели, о которых ничего не известно, не показываем: пустая строка выглядит ошибкой. */
  const weeks = $derived.by(() => {
    const days = studyDays(record, module, school.now, timeZone, WEEKS * 7);
    const all = Array.from({ length: WEEKS }, (_, week) => days.slice(week * 7, week * 7 + 7));
    const first = all.findIndex((own) => own.some(({ mark }) => mark !== 'unknown' && mark !== 'before'));
    return first < 0 ? [] : all.slice(first);
  });
  let shown = $state(6);
  const visible = $derived(feed.days.slice(0, shown));
</script>

{#snippet around()}
  <ul class="people">
    {#if mentor}
      <li>
        <span class="text-muted">Ментор</span>
        <a class="b-link" href={hrefTo({ screen: 'person', itemId: mentor.id })}>{mentor.name}</a>
        <a class="b-link" href={hrefTo({ screen: 'telegram', itemId: mentor.id })}>Написать</a>
      </li>
    {/if}
    {#if captain}
      <li>
        <span class="text-muted">Капитан</span>
        <a class="b-link" href={hrefTo({ screen: 'person', itemId: captain.id })}>{captain.name}</a>
        <a class="b-link" href={hrefTo({ screen: 'telegram', itemId: captain.id })}>Написать</a>
      </li>
    {/if}
  </ul>

  {#if back}
    {#if back.kind === 'asked'}
      <p class="mt-2">Твоя просьба вернуться ждёт решения.</p>
    {:else}
      <p class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        {#if back.kind !== 'closed'}
          <a class="b-btn b-btn-line" href={hrefTo({ screen: 'now' })}>
            {back.kind === 'refused' ? 'Попроситься снова' : 'Попроситься обратно'}
          </a>
        {/if}
        <a class="b-link" href={hrefTo(ALL_STREAMS)}>Другие потоки</a>
      </p>
    {/if}
  {:else}
  <section aria-labelledby="pause-block">
    <h2 id="pause-block" class="b-h2">Пауза</h2>
    <p>
      Взято {daysWord(offer.used)} из {offer.total}, осталось {offer.left}.
      {#if offer.kind === 'none' && offer.reason === 'in-session'}Идёт занятие: заверши его, и можно
        взять паузу.{/if}
      {#if offer.kind === 'none' && offer.reason === 'finished'}Пауза не нужна: программа пройдена,
        итог поставит ментор.{/if}
    </p>
    {#if offer.kind !== 'none'}
      <a class="b-btn b-btn-line mt-2 text-rest-text" href={hrefTo({ screen: 'pause' })}>
        {offer.kind === 'extend' ? 'Продлить паузу' : 'Взять паузу'}
      </a>
    {/if}
  </section>
  {/if}
{/snippet}

{#snippet leaving()}
  {#if !back}
    <p class="mt-6">
      <a class="b-link quiet" href={hrefTo({ screen: 'leave' })}>Покинуть учёбу</a>
    </p>
  {/if}
{/snippet}

{#snippet beside()}
  {@render around()}
  {@render leaving()}
{/snippet}

<Frame aside={wide.current ? beside : undefined} asideLabel={back ? 'Ментор и возврат' : 'Ментор и пауза'}>
  <h1 class="b-title" tabindex="-1" data-focus>{stream.title}</h1>
  <p class="mt-1 text-muted">
    {stream.finishedOn ? `Завершён ${dayTitle(stream.finishedOn)}` : `Идёт с ${dayTitle(stream.startsOn)}`}.
    Модуль «{module.title}».
  </p>
  <p class="mt-2"><StateSign tone={toneOf(sign)} text={signText(sign, school.now, timeZone)} /></p>
  {#if !wide.current}{@render around()}{/if}

  <section aria-labelledby="sessions-block">
    <h2 id="sessions-block" class="b-h2">Мои занятия</h2>
    <div class="weeks">
      {#each weeks as days (days[0]?.day)}
        <span class="from">{dayTitle(days[0]?.day ?? '')}</span>
        <DayDots {days} big />
      {/each}
    </div>
    <ol class="feed">
      {#each visible as { day, items } (day)}
        <li>
          <h3>{dayTitle(day)}, {weekday(day)}</h3>
          {#each items as item (item.at)}
            {#if item.kind === 'session'}
              {const facts = $derived(sessionFacts(item.session, school.now))}
              {const first = $derived(item.steps[0])}
              <p>
                {item.session.closed ? clockRange(facts.startedAt, facts.endedAt, timeZone) : 'Идёт сейчас'}, {duration(
                  facts.minutes,
                )}{item.steps.length > 0 ? `: ${stepsWord(item.steps.length)}` : ', новых шагов нет'}
              </p>
              {#if item.lessons.length > 0}
                <ul class="lessons">
                  {#each item.lessons as lesson (lesson.id)}
                    <li>
                      <a href={hrefTo({ screen: 'lesson', stepId: lesson.steps[0]?.id ?? null })}>{unbroken(lesson.title)}</a>
                    </li>
                  {/each}
                </ul>
              {:else if first}
                <p class="text-muted">Урок «{unbroken(first.lesson.title)}», не до конца</p>
              {/if}
              {#each item.projects as project (project.id)}
                <p class="font-semibold text-done-ink">Проект пройден: {unbroken(project.title)}</p>
              {/each}
            {:else}
              <p class="font-semibold text-rest-text">
                {item.pause.ended ? 'Была пауза' : 'Пауза'} по {dayTitle(item.pause.lastDay)}
              </p>
            {/if}
          {/each}
        </li>
      {:else}
        <li>Занятий ещё не было.</li>
      {/each}
    </ol>
    {#if feed.days.length > shown}
      <button class="b-link" onclick={() => (shown = feed.days.length)}>Показать все занятия</button>
    {:else if feed.days.length > 0 && !feed.fromStart}
      <p class="mt-2 text-muted">Более ранние занятия в макет не взяты.</p>
    {/if}
  </section>
  {#if !wide.current}{@render leaving()}{/if}
</Frame>

<style>
  .people {
    display: grid;
    grid-template-columns: max-content max-content 1fr;
    column-gap: 1.25rem;
    margin-top: 0.5rem;

    & li {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      align-items: center;
    }

    & a {
      justify-self: start;
    }
  }

  section {
    margin-top: 1.75rem;
  }

  .quiet {
    color: var(--muted);
  }

  .weeks {
    display: grid;
    grid-template-columns: max-content minmax(0, 14rem);
    align-items: center;
    gap: 0.25rem 1rem;
    margin-top: 0.625rem;
  }

  .from {
    color: var(--muted);
    font-family: var(--font-sign);
    font-variant-numeric: tabular-nums;
  }

  /* Дни на своей линии: сверху — последний. */
  .feed {
    margin-top: 1.125rem;

    & > li {
      position: relative;
      padding: 0 0 1.125rem 1.75rem;

      &::before {
        position: absolute;
        top: 0.625rem;
        bottom: -0.625rem;
        left: 0.375rem;
        width: 0.375rem;
        background: var(--done);
        content: '';
      }

      &:last-child::before {
        bottom: 0.5rem;
        border-radius: 0 0 0.1875rem 0.1875rem;
      }

      &::after {
        position: absolute;
        top: 0.375rem;
        left: 0.0625rem;
        width: 1rem;
        height: 1rem;
        border: 0.1875rem solid var(--bg);
        border-radius: 50%;
        background: var(--done);
        content: '';
      }
    }
  }

  h3 {
    font-weight: 700;
  }

  .lessons a {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    color: var(--here-text);
    line-height: 1.25;
    text-decoration: underline;
    text-decoration-color: color-mix(in oklab, currentColor 40%, transparent);
    text-underline-offset: 0.22em;
  }
</style>
