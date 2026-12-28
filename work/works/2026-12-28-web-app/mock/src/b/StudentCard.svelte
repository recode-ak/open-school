<script lang="ts">
  /** Студент вблизи: где стоит, что ждёт решения, как занимался. */
  import X from '@lucide/svelte/icons/x';
  import type { Stream } from '../../data/mock.types.ts';
  import { sessionFacts } from '../shared/facts.ts';
  import { feedOf } from '../shared/feed.ts';
  import { progressOf } from '../shared/facts.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { studyDays } from '../shared/days.ts';
  import { clockRange, dayOf, dayTitle } from '../shared/time.ts';
  import { steps as stepsWord, unbroken } from '../shared/words.ts';
  import DayDots from './DayDots.svelte';
  import DecisionBox from './DecisionBox.svelte';
  import MiniRoad from './MiniRoad.svelte';
  import { DAYS_SHOWN } from './rows.ts';
  import StateSign from './StateSign.svelte';
  import { toneOf } from './tone.ts';

  const {
    id,
    stream,
    mentorId,
    onclose,
    from = 'student',
  }: {
    /** Запись или заявка: после «Принять» это один и тот же человек на месте. */
    id: string;
    stream: Stream;
    mentorId: string;
    onclose?: () => void;
    /** Экран, где карточка открыта: на нём же остаёмся после решения. */
    from?: 'student' | 'tasks';
  } = $props();

  const zone = $derived(school.timeZone);
  const record = $derived(school.record(id));
  const request = $derived(record ? null : school.request(id));
  const person = $derived(school.person(record?.personId ?? request?.personId ?? ''));
  const module = $derived(school.module(stream.moduleId));
  const task = $derived(
    school
      .tasksOf(mentorId)
      .find((one) => ('recordId' in one ? one.recordId : one.requestId) === id) ?? null,
  );
  const sign = $derived(record ? signOf(record) : null);
  const progress = $derived(record && module ? progressOf(module, record.currentStepId) : null);
  const days = $derived(
    record && module ? studyDays(record, module, school.now, zone, DAYS_SHOWN) : [],
  );
  const feed = $derived(record && module ? feedOf(record, module, zone) : null);
  const recent = $derived(feed?.days.slice(0, 4) ?? []);
  const reviews = $derived(person ? school.reviewsAbout(person.id) : []);
  const reminder = $derived(record ? school.reminderOf(record.id) : undefined);
</script>

{#if person && module}
  <article>
    <header>
      <div class="min-w-0 flex-1">
        <h2 class="b-title name" tabindex="-1" data-focus>{person.name}</h2>
        {#if sign}
          <p class="mt-1"><StateSign tone={toneOf(sign)} text={signText(sign, school.now, zone)} /></p>
        {:else if request?.state.status === 'declined'}
          <p class="mt-1 text-muted">Заявка отклонена: {request.state.reason}</p>
        {/if}
      </div>
      {#if onclose}
        <button class="close" onclick={onclose} aria-label="Закрыть карточку"><X aria-hidden="true" /></button>
      {/if}
    </header>

    <div class="mt-3 empty:hidden">
      <DecisionBox {task} personId={person.id} {mentorId} timeZone={zone} {from} />
    </div>
    {#if !task && reminder && !school.decided.some(({ personId }) => personId === person.id)}
      <p class="mt-2 text-muted">Напомним о простое {dayTitle(reminder)}.</p>
    {/if}

    {#if record && progress}
      <section>
        <h3>Где сейчас</h3>
        {#if school.partMissing}
          <p class="missing">Прогресс: данные не получены</p>
        {:else}
          {#if progress.current}
            {const current = $derived(progress.current)}
            <p>
              Проект {current.projectNumber}. {unbroken(current.project.title)}
            </p>
            <p class="text-muted">
              Урок {current.project.lessons.indexOf(current.lesson) + 1} из {current.project.lessons
                .length}: {unbroken(current.lesson.title)}
            </p>
          {:else}
            <p>Программа пройдена: {progress.projectsTotal} проектов.</p>
          {/if}
          <div class="mt-2.5">
            <MiniRoad {module} done={progress.lessonsDone} tone={sign ? toneOf(sign) : 'here'} numbers />
          </div>
        {/if}
      </section>

      <section>
        <h3>Занятия</h3>
        {#if record.status === 'active'}
          <DayDots {days} big />
          <p class="ends" aria-hidden="true"><span>{dayTitle(days[0]?.day ?? '')}</span><span>сегодня</span></p>
        {/if}
        <ul class="feed">
          {#each recent as { day, items } (day)}
            {#each items as item (item.at)}
              <li>
                <span class="day">{dayTitle(day)}</span>
                {#if item.kind === 'session'}
                  {const facts = $derived(sessionFacts(item.session, school.now))}
                  <span>
                    {item.session.closed ? clockRange(facts.startedAt, facts.endedAt, zone) : 'идёт сейчас'}{#if !school.partMissing}, {item.steps.length > 0 ? stepsWord(item.steps.length) : 'новых шагов нет'}{/if}
                    {#each school.partMissing ? [] : item.lessons as lesson (lesson.id)}
                      <span class="block text-muted">{unbroken(lesson.title)}</span>
                    {/each}
                  </span>
                {:else}
                  <span class="text-rest-text">Пауза по {dayTitle(item.pause.lastDay)}</span>
                {/if}
              </li>
            {/each}
          {:else}
            <li class="text-muted">Занятий ещё не было</li>
          {/each}
        </ul>
      </section>

      {#if record.idle && sign?.kind === 'silent' && !task}
        <section>
          <h3>Сроки</h3>
          <p>Запись «перестал учиться»: {dayTitle(record.idle.lapsesOn)}.</p>
        </section>
      {/if}
    {:else if request}
      <section>
        <h3>О себе</h3>
        <p>{unbroken(person.about ?? 'Не заполнено.')}</p>
        <p class="mt-1 text-muted">
          Заявка — {dayTitle(dayOf(Date.parse(request.requestedAt), zone))}.
        </p>
      </section>
    {/if}

    <footer>
      {#if !(task?.kind === 'student-idle')}
        <a class="b-btn b-btn-line text-here-text" href={hrefTo({ screen: 'telegram', itemId: person.id })}>Написать</a>
      {/if}
      <a class="b-link" href={hrefTo({ screen: 'person', itemId: person.id })}>
        О себе и отзывы{reviews.length > 0 ? `: ${reviews.length}` : ''}
      </a>
      {#if school.hasUsersPage(person.id)}
        <a class="b-link" href={hrefTo({ screen: 'users', itemId: person.id })}>Открыть в users</a>
      {/if}
    </footer>
  </article>
{:else}
  <p>Такого студента в потоке нет.</p>
{/if}

<style>
  header {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .name {
    font-size: 1.75rem;
  }

  .close {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.375rem -0.5rem 0 0;
    border-radius: 0.5rem;
    color: var(--muted);

    &:hover {
      background: var(--surface);
      color: var(--ink);
    }
  }

  section {
    margin-top: 1.25rem;
  }

  h3 {
    margin-bottom: 0.25rem;
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 750;
  }

  .missing {
    color: var(--stop-text);
    font-weight: 650;
  }

  .ends {
    display: flex;
    justify-content: space-between;
    max-width: 22rem;
    color: var(--muted);
    font-size: 0.9375rem;
  }

  .feed {
    margin-top: 0.5rem;

    & li {
      display: grid;
      grid-template-columns: 6.5rem 1fr;
      gap: 0.5rem;
      padding-block: 0.3125rem;
      line-height: 1.35;
    }

    & li + li {
      border-top: 1px solid var(--line);
    }

    & li:not(:has(.day)) {
      display: block;
    }
  }

  .day {
    font-weight: 600;
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1.25rem;
    margin-top: 1.25rem;
  }
</style>
