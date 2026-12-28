<script lang="ts">
  import '@fontsource-variable/sofia-sans';
  import '@fontsource-variable/sofia-sans-semi-condensed';
  import { onMount, tick, untrack } from 'svelte';
  import type { Lesson } from '../../data/mock.types.ts';
  import { progressOf } from '../shared/facts.ts';
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import CourseView from './CourseView.svelte';
  import EnrollView from './EnrollView.svelte';
  import Frame from './Frame.svelte';
  import LessonView from './LessonView.svelte';
  import MyStream from './MyStream.svelte';
  import Outside from './Outside.svelte';
  import PeopleView from './PeopleView.svelte';
  import Places from './Places.svelte';
  import ProgramRail from './ProgramRail.svelte';
  import { lessonPlace } from './road.ts';
  import { desk, wide } from './screen.svelte.ts';
  import Skeleton from './Skeleton.svelte';
  import StreamsView from './StreamsView.svelte';
  import StreamView from './StreamView.svelte';
  import TasksView from './TasksView.svelte';
  import Unavailable from './Unavailable.svelte';
  import { homeOf, lessonPart, type Place, placeOf, studyOfViewer, viewerOf } from './viewer.ts';

  const { route }: { route: Route } = $props();

  untrack(() => school.enter(route.personId));

  const viewer = $derived(viewerOf(route.personId));
  const timeZone = $derived(school.person(route.personId)?.timeZone ?? school.timeZone);
  const record = $derived(viewer.kind === 'student' ? viewer.record : null);
  /** Своя дорога — и у того, кто ушёл. */
  const own = $derived(studyOfViewer(viewer));
  const place = $derived(placeOf(route.screen, viewer));

  type View = Place | 'lesson' | 'enroll' | 'person' | 'outside';
  const view = $derived.by((): View => {
    switch (route.screen) {
      case 'lesson':
      case 'read':
        return 'lesson';
      case 'enroll':
      case 'person':
        return route.screen;
      case 'telegram':
      case 'users':
        return 'outside';
      case 'student':
        return viewer.kind === 'mentor' ? 'stream' : 'person';
      default:
        return place;
    }
  });
  const isLesson = $derived(view === 'lesson');
  /** Общие сбои — у мест; урок и запись уже открыты. */
  const canBreak = $derived(!['lesson', 'enroll', 'outside'].includes(view));

  // --- Время идёт только на занятии, начатом здесь ---
  const studyId = $derived(record && school.studyOf(record).kind === 'in-session' ? record.id : null);
  $effect(() => {
    const id = studyId;
    if (!id) return;
    const timer = setInterval(() => {
      const now = school.record(id);
      if (now) school.advance(now, 1000);
    }, 1000);
    return () => clearInterval(timer);
  });

  // --- Новый экран: прокрутка на своё место, фокус — на заголовок ---
  const viewKey = $derived.by(() => {
    if (view === 'lesson') {
      const id = route.stepId ?? route.itemId ?? untrack(() => record?.currentStepId) ?? null;
      const lesson = school.modules.map((module) => lessonPlace(module, id)?.lesson.id).find(Boolean);
      return `lesson/${lesson}`;
    }
    if (view === 'stream' && route.screen === 'student') return desk.current ? 'stream' : `card/${route.itemId}`;
    if (wide.current && view === 'person') return 'people';
    if (view === 'people') return view;
    if (view === 'course' || (view === 'tasks' && wide.current)) return view;
    return `${view}/${route.itemId ?? ''}`.replace(/^stream\/$/, 'stream');
  });
  // Пришли со входа макета или другим человеком: прежняя прокрутка — не отсюда.
  onMount(() => scrollTo({ top: router.scroll }));
  let seen = untrack(() => viewKey);
  $effect(() => {
    if (viewKey === seen) return;
    seen = viewKey;
    scrollTo({ top: router.scroll });
    tick().then(() =>
      [...document.querySelectorAll<HTMLElement>('[data-focus]')].at(-1)?.focus({ preventScroll: true }),
    );
  });

  // --- Слева на уроке — его участок дороги ---
  const openLesson = $derived.by(() => {
    if (!isLesson) return null;
    const id = route.stepId ?? route.itemId ?? record?.currentStepId ?? null;
    for (const module of school.modules) {
      const found = lessonPlace(module, id);
      if (found) return { module, lesson: found.lesson };
    }
    return null;
  });
  const ownProgress = $derived(
    own && openLesson && school.moduleOf(own) === openLesson.module
      ? progressOf(openLesson.module, own.currentStepId)
      : null,
  );
  const here = $derived(
    ownProgress && openLesson
      ? (lessonPlace(openLesson.module, own?.currentStepId ?? null)?.index ?? null)
      : null,
  );
  const lessonHref = (lesson: Lesson) => {
    const isCurrent = ownProgress?.current?.lesson === lesson;
    return hrefTo(lessonPart(viewer, lesson, isCurrent ? ownProgress?.current?.step.id : undefined));
  };

  const statusWords = { enrolling: 'набор', running: 'идёт', finished: 'завершён' } as const;
  const streamOrder = { running: 0, enrolling: 1, finished: 2 } as const;
  const streams = $derived(school.streams.toSorted((a, b) => streamOrder[a.status] - streamOrder[b.status]));
  const ownStreamId = $derived(
    viewer.kind === 'mentor' ? viewer.stream.id : (own?.streamId ?? null),
  );
</script>

<svelte:head>
  <title>Макет Б</title>
</svelte:head>

<div class={['shell', { 'on-lesson': isLesson }]}>
  {#if desk.current}
    <div class="left">
      <Places {viewer} personId={route.personId} active={place} />
      {#if openLesson}
        <div class="rail">
          <ProgramRail
            module={openLesson.module}
            lesson={openLesson.lesson}
            {viewer}
            {here}
            painted={ownProgress?.lessonsDone ?? 0}
            href={lessonHref}
          />
        </div>
      {:else}
        <nav class="streams" aria-label="Потоки">
          <h2>Потоки</h2>
          <ul>
            {#each streams as stream (stream.id)}
              <li>
                <a
                  href={hrefTo(
                    stream.id === ownStreamId
                      ? { screen: homeOf(viewer) === 'stream' ? 'now' : 'stream' }
                      : { screen: 'stream', itemId: stream.id },
                  )}
                  aria-current={view === 'stream' &&
                  (route.screen === 'stream' && route.itemId ? route.itemId : ownStreamId) === stream.id
                    ? 'page'
                    : undefined}
                >
                  {stream.title}
                  <span class="when">
                    {statusWords[stream.status]}{stream.status === 'enrolling' ? `, начало ${dayTitle(stream.startsOn)}` : ''}
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        </nav>
      {/if}
    </div>
  {/if}

  <div class="stage">
    {#if canBreak && school.unavailable}
      <Frame><Unavailable /></Frame>
    {:else if canBreak && school.loading}
      <Skeleton {place} {viewer} />
    {:else if view === 'lesson'}
      {#key viewKey}<LessonView {route} {viewer} {timeZone} />{/key}
    {:else if view === 'course'}
      <CourseView {route} {viewer} {timeZone} />
    {:else if view === 'stream'}
      {#if viewer.kind === 'mentor'}
        <StreamView {route} own={viewer.stream} />
      {:else if own && (!route.itemId || route.itemId === own.streamId)}
        <MyStream record={own} {timeZone} />
      {:else}
        <StreamsView {route} {viewer} />
      {/if}
    {:else if view === 'tasks'}
      <TasksView {route} {viewer} />
    {:else if view === 'people' || view === 'person'}
      <PeopleView {route} {viewer} />
    {:else if view === 'enroll'}
      <EnrollView {route} />
    {:else}
      <Outside {route} />
    {/if}
  </div>

  {#if !desk.current && !isLesson}
    <Places {viewer} personId={route.personId} active={place} bottom />
  {/if}
</div>

<style>
  .shell {
    min-height: calc(100svh - 2.75rem);
    padding-bottom: calc(3.75rem + env(safe-area-inset-bottom));
  }

  .on-lesson {
    padding-bottom: 0;
    background: var(--sheet);
  }

  @media (width >= 64rem) {
    .shell {
      display: grid;
      grid-template-columns: 13.5rem minmax(0, 1fr);
      min-height: calc(100vh - var(--mock-sticky));
      padding-bottom: 0;
    }

    .left {
      position: sticky;
      top: var(--mock-sticky);
      height: calc(100vh - var(--mock-sticky));
      padding-top: 1.25rem;
      overflow-y: auto;
      border-right: 1px solid var(--line);
      background: var(--sheet);
      overscroll-behavior: contain;
    }

    .on-lesson .left {
      background: var(--bg);
    }

    .rail {
      margin-top: 0.75rem;
      padding-top: 0.5rem;
      border-top: 1px solid var(--line);
    }

    .streams {
      margin-top: 1.5rem;
      padding-inline: 1.25rem;

      & h2 {
        color: var(--muted);
        font-weight: 600;
      }

      & a {
        display: block;
        padding-block: 0.5rem;
        font-family: var(--font-sign);
        font-size: 1.0625rem;
        font-weight: 600;
        line-height: 1.25;

        &:hover {
          text-decoration: underline;
          text-underline-offset: 0.2em;
        }

        &[aria-current] {
          font-weight: 800;
        }
      }

      & .when {
        display: block;
        color: var(--muted);
        font-weight: 500;
      }
    }
  }

  @media (width >= 80rem) {
    .shell {
      grid-template-columns: 16.5rem minmax(0, 1fr);
    }
  }
</style>
