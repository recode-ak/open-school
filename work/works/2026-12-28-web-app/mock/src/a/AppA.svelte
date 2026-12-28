<script lang="ts">
  import { untrack } from 'svelte';
  import type { Route } from '../shared/route.ts';
  import { school } from '../shared/school.svelte.ts';
  import Later from './Later.svelte';
  import Lesson from './Lesson.svelte';
  import Loading from './Loading.svelte';
  import Nav from './Nav.svelte';
  import Now from './Now.svelte';
  import ProgramPanel from './ProgramPanel.svelte';
  import Summary from './Summary.svelte';
  import Unavailable from './Unavailable.svelte';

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

  $effect(() => {
    void route.screen;
    scrollTo(0, 0);
  });
</script>

{#if person && record && route.screen === 'lesson'}
  <Lesson {route} {record} />
{:else if person && record && route.screen === 'summary'}
  <Summary {person} {record} />
{:else}
  <Nav {route}>
    {#if school.loading}
      <Loading />
    {:else if school.unavailable}
      <Unavailable />
    {:else if route.screen === 'tasks'}
      <Later title="Задачи" />
    {:else if route.screen === 'school'}
      <Later title="Школа" />
    {:else if person && record}
      <Now {person} {record} />
    {:else}
      <Later title={person?.name ?? 'Такого человека нет'} />
    {/if}
  </Nav>
{/if}

{#if record}
  <ProgramPanel {record} {route} />
{/if}
