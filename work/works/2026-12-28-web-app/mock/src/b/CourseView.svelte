<script lang="ts">
  /** Программа дорогой: первый экран студента и гостя, карта группы у ментора. */
  import { tick, untrack } from 'svelte';
  import { cubicInOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import type { Lesson, ModuleInfo } from '../../data/mock.types.ts';
  import { lastSession, progressOf } from '../shared/facts.ts';
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import { lessons as lessonsWord, projects as projectsWord } from '../shared/words.ts';
  import Frame from './Frame.svelte';
  import HereSign from './HereSign.svelte';
  import LeaveBox from './LeaveBox.svelte';
  import LeftSign from './LeftSign.svelte';
  import PauseBox from './PauseBox.svelte';
  import ProjectDetails from './ProjectDetails.svelte';
  import Road, { type Finisher, type Pin } from './Road.svelte';
  import { dayMarks, lessonPlace, roadOf, type Stretch } from './road.ts';
  import { calm, wide } from './screen.svelte.ts';
  import StreamCard from './StreamCard.svelte';
  import { toneOf } from './tone.ts';
  import { lessonPart, moduleOfViewer, projectPart, studyOfViewer, type Viewer } from './viewer.ts';
  import WaitingList from './WaitingList.svelte';

  const { route, viewer, timeZone }: { route: Route; viewer: Viewer; timeZone: string } = $props();

  const module = $derived(moduleOfViewer(viewer));
  /** Гость видит дорогу целиком, остальные — свой модуль. */
  const roads = $derived<readonly ModuleInfo[]>(module ? [module] : school.modules);
  const record = $derived(viewer.kind === 'student' ? viewer.record : null);
  /** Своя дорога — и у того, кто ушёл: пройденное и место на ней остались. */
  const own = $derived(studyOfViewer(viewer));
  const progress = $derived(own && module ? progressOf(module, own.currentStepId) : null);
  const summary = $derived(route.screen === 'summary');
  /** Записан или учится: есть откуда уходить. */
  const leaving = $derived(
    route.screen === 'leave' && (viewer.kind === 'student' || viewer.kind === 'enrolled'),
  );
  const pausing = $derived(route.screen === 'pause' && record !== null);

  const here = $derived.by(() => {
    if (own && module) return lessonPlace(module, own.currentStepId)?.index ?? null;
    return viewer.kind === 'mentor' || viewer.kind === 'guest' ? null : 0;
  });
  const target = $derived.by(() => {
    if (!progress) return 0;
    return here === null ? progress.lessonsTotal : here + 0.5;
  });

  /** Итог: дорога красится от места, где занятие началось. */
  const before = untrack(() => {
    const first = record ? lastSession(record)?.completed[0]?.stepId : undefined;
    if (!summary || !first || !module) return target;
    return (lessonPlace(module, first)?.index ?? target) + 0.5;
  });
  const painted = new Tween(before, { duration: 1400, easing: cubicInOut });
  let settled = $state(untrack(() => before === target));
  $effect(() => {
    const instant = calm.current || !untrack(() => summary);
    painted.set(target, { duration: instant ? 0 : 1400, delay: instant ? 0 : 350 }).then(() => (settled = true));
  });
  /** Пока дорога красится, отметка едет вместе с краской. */
  const shownHere = $derived(
    here === null || settled ? here : Math.min(here, Math.floor(painted.current)),
  );

  const tone = $derived.by(() => {
    if (viewer.kind === 'applicant') return 'wait' as const;
    if (viewer.kind === 'left')
      return school.returnOf(viewer.record).kind === 'asked' ? ('wait' as const) : ('away' as const);
    if (!record || summary) return 'here' as const;
    const { kind } = school.studyOf(record);
    return kind === 'paused' ? ('rest' as const) : kind === 'returnable' ? ('wait' as const) : ('here' as const);
  });
  const marks = $derived(own && module ? dayMarks(own, module, timeZone) : undefined);

  const pins = $derived.by((): readonly Pin[] => {
    if (viewer.kind !== 'mentor' || !module || school.partMissing) return [];
    const groups = school.groupsOf(viewer.stream);
    return Object.values(groups)
      .flat()
      .flatMap(({ record, personId }): Pin[] => {
        if (!record || record.status !== 'active') return [];
        const place = lessonPlace(module, record.currentStepId);
        if (!place) return [];
        const sign = signOf(record);
        return [
          {
            id: record.id,
            name: school.person(personId)?.name ?? personId,
            at: place.index,
            tone: toneOf(sign),
            href: hrefTo({ screen: 'student', itemId: record.id }),
            note: signText(sign, school.now, timeZone),
          },
        ];
      });
  });
  /** Программа пройдена: стоят у флага. */
  const atFinish = $derived.by((): readonly Finisher[] =>
    viewer.kind === 'mentor' && !school.partMissing
      ? Object.values(school.groupsOf(viewer.stream))
          .flat()
          .flatMap(({ record, personId }) =>
            record?.status === 'active' && record.currentStepId === null
              ? [
                  {
                    id: record.id,
                    name: school.person(personId)?.name ?? personId,
                    tone: toneOf(signOf(record)),
                    href: hrefTo({ screen: 'student', itemId: record.id }),
                    note: signText(signOf(record), school.now, timeZone),
                  },
                ]
              : [],
          )
      : [],
  );

  const plans = $derived(new Map(roads.map((road) => [road.id, roadOf(road.projects)])));
  const allStretches = $derived([...plans.values()].flatMap(({ stretches }) => stretches));
  const selectedId = $derived(route.screen === 'course' ? route.itemId : null);
  /** Справа всегда есть о чём: выбранный участок, свой нынешний или первый. */
  const shown = $derived<Stretch | undefined>(
    allStretches.find(({ project }) => project.id === selectedId) ??
      allStretches.find(({ stops }) => here !== null && stops.some(({ index }) => index === here)) ??
      (own ? allStretches.at(-1) : undefined),
  );

  const lessonHref = (lesson: Lesson) => {
    const isCurrent = progress?.current?.lesson === lesson;
    return hrefTo(lessonPart(viewer, lesson, isCurrent ? progress?.current?.step.id : undefined));
  };
  const projectHref = (id: string) =>
    hrefTo(projectPart(viewer, id === selectedId && !wide.current ? null : id));

  const openStreams = $derived(
    school.streams
      .filter(({ status }) => status !== 'finished')
      .toSorted((a, b) => (a.status === 'enrolling' ? -1 : 1) - (b.status === 'enrolling' ? -1 : 1)),
  );
  const nearest = $derived(openStreams.find(({ status }) => status === 'enrolling'));
  const totals = $derived({
    projects: roads.reduce((sum, road) => sum + road.projects.length, 0),
    lessons: roads.flatMap(({ projects }) => projects).reduce((sum, { lessons }) => sum + lessons.length, 0),
  });
  /** Модули, пройденные до этого: дорога началась не здесь. */
  const passedBefore = $derived(
    own
      ? school.recordsOf(route.personId).flatMap((past) =>
          past.outcome && past.id !== own.id
            ? [{ module: school.moduleOf(past), at: past.outcome.at }]
            : [],
        )
      : [],
  );

  /** На дороге есть урок, который в макете можно прочитать. */
  const sample = $derived(
    roads.flatMap(({ projects }) => projects).flatMap(({ lessons }) => lessons).find(({ steps }) => steps.some(({ content }) => content)),
  );

  const scrollToHere = async () => {
    await tick();
    // Программа пройдена: знак стоит под дорогой, и уход открывают прямо на нём.
    const under = box !== 'sign' || viewer.kind === 'left' ? '.sign-gap' : null;
    const row =
      document.querySelector<HTMLElement>('.row.here') ??
      (under && document.querySelector<HTMLElement>(under));
    if (!row || router.scroll > 0) return;
    const { bottom, top } = row.getBoundingClientRect();
    const room = innerHeight - 90;
    if (bottom <= room) return;
    scrollTo({ top: scrollY + Math.min(top - 70, bottom - room) });
  };
  $effect(() => {
    if (!untrack(() => route.itemId)) scrollToHere();
  });
  /** Пауза или уход открылись, записались: место то же, прокрутка и фокус — на знаке. */
  const box = $derived(leaving ? 'leave' : pausing ? 'pause' : 'sign');
  let seenBox = untrack(() => box);
  $effect(() => {
    if (box === seenBox) return;
    seenBox = box;
    tick().then(() => {
      const gap = document.querySelector<HTMLElement>('.sign-gap');
      const target = gap?.querySelector<HTMLElement>('h2, .b-sign');
      target?.focus({ preventScroll: true });
      if (!gap) return;
      const { top, bottom } = gap.getBoundingClientRect();
      if (top < 110 || bottom > innerHeight - 90)
        scrollBy({ top: top - 110, behavior: calm.current ? 'auto' : 'smooth' });
    });
  });
  /** Раскрытый участок держим на виду: выше мог закрыться другой. */
  $effect(() => {
    const id = selectedId;
    if (!id || wide.current) return;
    tick().then(() => {
      const row = document.querySelector<HTMLElement>(`[data-project="${id}"]`);
      const top = row?.getBoundingClientRect().top ?? 0;
      if (row && (top < 60 || top > innerHeight * 0.55))
        row.scrollIntoView({ behavior: calm.current ? 'auto' : 'smooth', block: 'start' });
    });
  });
</script>

{#snippet details(stretch: Stretch)}
  <ProjectDetails
    {stretch}
    {here}
    painted={target}
    {marks}
    {lessonHref}
    inline={!wide.current}
  />
{/snippet}

{#snippet sign()}
  {#if leaving && (viewer.kind === 'student' || viewer.kind === 'enrolled')}
    <LeaveBox record={viewer.record} {timeZone} />
  {:else if pausing && record}
    <PauseBox {record} {timeZone} />
  {:else if record}
    <HereSign {record} {timeZone} {summary} />
  {:else if viewer.kind === 'left'}
    <LeftSign record={viewer.record} {timeZone} />
  {:else if viewer.kind === 'enrolled'}
    {const stream = $derived(school.streamOf(viewer.record))}
    <section class="b-sign" aria-label="Ты здесь">
      <p class="sign-title">Ты в потоке, начало {dayTitle(stream.startsOn)}</p>
      <p class="mt-1.5">
        Ведёт {school.person(stream.mentorId)?.name}. Когда ментор запустит поток, придёт сообщение.
        Программу можно читать уже сейчас.
      </p>
    </section>
  {:else if viewer.kind === 'applicant'}
    {const stream = $derived(school.stream(viewer.request.streamId))}
    {const asked = $derived(dayTitle(dayOf(Date.parse(viewer.request.requestedAt), timeZone)))}
    <section class="b-sign wait" aria-label="Ты здесь">
      <p class="sign-title">
        Заявка у ментора с {asked}
      </p>
      <p class="mt-1.5">
        Поток уже идёт, поэтому решает {school.person(stream?.mentorId ?? '')?.name}. Примет —
        начнёшь отсюда, с первого урока. Откажет — напишет причину, подать снова можно сразу.
      </p>
      {#if sample}
        <a class="b-btn b-btn-main mt-3.5" href={lessonHref(sample)}>Почитать первый урок</a>
      {/if}
    </section>
  {/if}
{/snippet}

{#snippet aside()}
  {#if shown}
    {@render details(shown)}
  {:else if viewer.kind === 'mentor'}
    <h2 class="b-h2">Ждёт тебя</h2>
    <WaitingList personId={route.personId} />
    <p class="mt-5 text-muted">
      Нажми на человека на дороге — откроется его карточка, на проект — уроки проекта.
    </p>
  {:else}
    <h2 class="b-h2">Как сюда попасть</h2>
    <div class="mt-4 space-y-8">
      {#each openStreams as stream (stream.id)}<StreamCard {stream} {viewer} />{/each}
    </div>
  {/if}
{/snippet}

<Frame aside={wide.current ? aside : undefined} asideLabel="Подробно">
  <header>
    <h1 class="b-title" tabindex="-1" data-focus>
      {module ? module.title : 'Программа школы'}
    </h1>
    {#if progress}
      <p class="mt-1 text-muted">
        {#if progress.current}
          Пройдено: {projectsWord(progress.projectsDone)}, {lessonsWord(progress.lessonsDone)}. Впереди
          {lessonsWord(progress.lessonsTotal - progress.lessonsDone)}.
        {:else}
          Пройдено: {projectsWord(progress.projectsDone)}, {lessonsWord(progress.lessonsDone)}.
        {/if}
      </p>
    {:else if viewer.kind === 'mentor'}
      <p class="mt-1 text-muted">
        {viewer.stream.title}: где сейчас каждый.
        {#if school.partMissing}<strong class="text-stop-text">Прогресс: данные не получены.</strong>{/if}
      </p>
    {:else if viewer.kind === 'guest'}
      <p class="mt-1.5">
        Первые два модуля: {projectsWord(totals.projects)}, {lessonsWord(totals.lessons)}.
        Ведёт <a class="b-inline" href={hrefTo({ screen: 'person', itemId: nearest?.mentorId ?? null })}>{school.person(nearest?.mentorId ?? '')?.name}</a>.
        Нажми на проект — увидишь уроки, вход не нужен.
      </p>
      {#if nearest}
        <p class="mt-3 flex flex-wrap gap-x-5">
          {#if sample}<a class="b-link" href={lessonHref(sample)}>Прочитать урок целиком</a>{/if}
          {#if !wide.current}
            <a
              class="b-link"
              href={hrefTo({ screen: 'enroll', itemId: nearest.id })}
              onclick={(event) => {
                event.preventDefault();
                document.getElementById('way-in')?.scrollIntoView({ behavior: calm.current ? 'auto' : 'smooth' });
              }}
            >
              Ближайший поток — {dayTitle(nearest.startsOn)}
            </a>
          {/if}
        </p>
      {/if}
    {:else}
      <p class="mt-1 text-muted">
        {projectsWord(totals.projects)}, {lessonsWord(totals.lessons)}.
      </p>
    {/if}
    {#if own}
      <ul class="legend" aria-hidden="true">
        <li class="l-done">пройдено</li>
        <li class="l-ahead">впереди</li>
        {#if marks?.size}<li class="l-day">{dayTitle([...marks.values()].at(-1)?.day ?? '').replace(/(\S+ \S{3})\S*/, '$1')} — день занятия</li>{/if}
      </ul>
    {/if}
  </header>

  {#each passedBefore as past (past.module.id)}
    <p class="before">
      <span class="before-way" aria-hidden="true"></span>
      {past.module.title} — модуль пройден {dayTitle(dayOf(Date.parse(past.at), timeZone))}
    </p>
  {/each}

  {#each roads as road, order (road.id)}
    <section class="road-block" aria-label={roads.length > 1 ? road.title : undefined}>
      {#if roads.length > 1}
        <h2 class="b-h2">Модуль {order + 1}. {road.title}</h2>
        <p class="mb-2 text-muted">{road.goal}</p>
      {/if}
      <Road
        module={road}
        painted={painted.current}
        here={shownHere}
        {tone}
        {marks}
        {pins}
        finishers={atFinish}
        selected={wide.current ? (shown?.project.id ?? null) : selectedId}
        inline={!wide.current}
        {projectHref}
        {lessonHref}
        sign={here === null ? undefined : sign}
        {details}
      />
    </section>
  {/each}

  {#if own && here === null}
    <div class="sign-gap mt-6">{@render sign()}</div>
  {/if}

  {#if viewer.kind === 'guest'}
    <section id="way-in" class="mt-10 scroll-mt-16" aria-labelledby="way-in-title">
      <h2 id="way-in-title" class="b-title">Дальше — вместе с потоком</h2>
      <p class="mt-1.5">
        Читать можно и так. В потоке есть группа и ментор, которому можно написать, а занятия
        отмечаются на дороге.
      </p>
      <div class="mt-5 grid gap-8 lg:grid-cols-2">
        {#each openStreams as stream (stream.id)}<StreamCard {stream} {viewer} />{/each}
      </div>
    </section>
  {/if}
</Frame>

<style>
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.125rem 1.125rem;
    margin-top: 0.5rem;
    color: var(--muted);
    font-family: var(--font-sign);
    font-size: 1rem;

    & li {
      display: flex;
      align-items: center;
      gap: 0.4375rem;
    }

    & .l-done::before,
    & .l-ahead::before {
      width: 1.5rem;
      height: 0.625rem;
      border-radius: 0.3125rem;
      background: var(--done);
      content: '';
    }

    & .l-ahead::before {
      background: var(--road);
    }
  }

  .before {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.875rem;
    font-family: var(--font-sign);
    font-weight: 600;
  }

  .before-way {
    width: 2.5rem;
    height: 0.75rem;
    border-radius: 0.375rem;
    background: var(--done);
  }

  .road-block {
    margin-top: 1rem;
  }

  .road-block + .road-block {
    margin-top: 2.25rem;
  }

  .wait {
    --sign: var(--wait);
  }

  .sign-title {
    font-family: var(--font-sign);
    font-size: 1.4375rem;
    font-weight: 750;
    line-height: 1.15;
  }
</style>
