<script lang="ts">
  import { untrack } from 'svelte';
  import type { Route } from '../shared/route.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import Course from './Course.svelte';
  import Enroll from './Enroll.svelte';
  import Guest from './Guest.svelte';
  import Later from './Later.svelte';
  import Leave from './Leave.svelte';
  import Left from './Left.svelte';
  import Lesson from './Lesson.svelte';
  import Loading from './Loading.svelte';
  import Nav from './Nav.svelte';
  import Now from './Now.svelte';
  import Pause from './Pause.svelte';
  import PersonPage from './PersonPage.svelte';
  import ProgramPanel from './ProgramPanel.svelte';
  import Progress from './Progress.svelte';
  import Queue from './Queue.svelte';
  import Read from './Read.svelte';
  import School from './School.svelte';
  import Stream from './Stream.svelte';
  import Student from './Student.svelte';
  import Summary from './Summary.svelte';
  import Telegram from './Telegram.svelte';
  import Unavailable from './Unavailable.svelte';
  import Waiting from './Waiting.svelte';

  const { route }: { route: Route } = $props();

  const person = $derived(school.person(route.personId));
  const record = $derived(school.recordOf(route.personId));
  const studying = $derived(
    record !== null && school.studyOf(record).kind === 'in-session',
  );

  untrack(() => school.enter(route.personId));

  // Время идёт, пока идёт занятие. Берём прошедшее, а не часы компьютера.
  $effect(() => {
    if (!studying) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const elapsed = performance.now() - last;
      last += elapsed;
      const current = school.recordOf(route.personId);
      if (current) school.advance(current, elapsed);
    }, 1000);
    return () => clearInterval(timer);
  });

  const mentored = $derived(school.mentoredBy(route.personId));
  const opened = $derived(school.record(route.itemId));
  const about = $derived(school.person(route.itemId ?? ''));
  const module = $derived(school.module(route.itemId));
  const entering = $derived(school.stream(route.itemId));

  const enrolled = $derived(school.enrolledOf(route.personId));
  const left = $derived(school.leftOf(route.personId));
  /** Откуда уходят: учёба или место в потоке, который ещё не начался. */
  const leavable = $derived(record ?? enrolled);
  const requested = $derived.by(() => {
    const request = school.requestOf(route.personId);
    return request?.state.status === 'requested' ? request : null;
  });

  // Новый экран — сверху, «Назад» — туда, где был.
  const place = $derived(`${route.screen}/${route.itemId}`);
  $effect(() => {
    void place;
    scrollTo(0, router.scroll);
  });
</script>

{#if route.screen === 'telegram'}
  <Telegram person={school.person(route.itemId ?? '')} />
{:else if route.screen === 'read'}
  <Read lessonId={route.itemId} />
{:else if person && entering && route.screen === 'enroll'}
  <Enroll {person} stream={entering} />
{:else if person && record && route.screen === 'lesson'}
  <Lesson {route} {record} />
{:else if person && record && route.screen === 'summary'}
  <Summary {person} {record} />
{:else}
  <Nav {route}>
    {#if school.loading}
      <Loading />
    {:else if school.unavailable}
      <Unavailable />
    {:else if !person}
      <Later title="Такого человека нет" />
    {:else if route.screen === 'users'}
      <Later
        title="Страница в users"
        note="Она живёт в другом приложении. В макете такая страница есть только у Айдара."
        back={{ screen: 'now' }}
      />
    {:else if leavable && route.screen === 'leave'}
      <Leave record={leavable} />
    {:else if opened && route.screen === 'student'}
      <Student viewer={person} record={opened} />
    {:else if about && route.screen === 'person'}
      <PersonPage viewer={person} person={about} />
    {:else if module && route.screen === 'course'}
      <Course {person} {module} />
    {:else if school.isNewcomer(person.id)}
      <Guest {person} />
    {:else if route.screen === 'tasks'}
      <Queue {person} taskId={route.itemId} />
    {:else if route.screen === 'school'}
      <School {person} />
    {:else if (record ?? left) && route.screen === 'progress'}
      <Progress {person} record={(record ?? left)!} />
    {:else if record && route.screen === 'pause'}
      <Pause {record} />
    {:else if mentored}
      <Stream {person} stream={mentored} />
    {:else if record}
      <Now {person} {record} />
    {:else if enrolled || requested}
      <Waiting {person} record={enrolled} request={requested} />
    {:else if left}
      <Left {person} record={left} />
    {:else}
      <Later title={person.name} />
    {/if}
  </Nav>
{/if}

{#if record}
  <ProgramPanel {record} {route} />
{/if}
