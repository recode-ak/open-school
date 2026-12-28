<script lang="ts">
  /** Поток у ментора: таблица стоит на месте, карточка открывается рядом. */
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import { tick } from 'svelte';
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf } from '../shared/stream.ts';
  import { dayTitle } from '../shared/time.ts';
  import type { Stream } from '../../data/mock.types.ts';
  import Frame from './Frame.svelte';
  import { rowGroups, type Order } from './rows.ts';
  import { desk, wide } from './screen.svelte.ts';
  import StreamTable from './StreamTable.svelte';
  import StudentCard from './StudentCard.svelte';
  import WaitingList from './WaitingList.svelte';

  const { route, own }: { route: Route; own: Stream } = $props();

  const cardId = $derived(route.screen === 'student' ? route.itemId : null);
  const stream = $derived(
    school.stream(school.record(cardId)?.streamId ?? (route.screen === 'stream' ? route.itemId : null)) ?? own,
  );
  const module = $derived(school.module(stream.moduleId));
  let order = $state.raw<Order>({ by: 'last', up: true });
  const groups = $derived(module ? rowGroups(stream, module, order) : []);
  const people = $derived(groups.flatMap(({ rows }) => rows));
  const active = $derived(people.filter(({ record }) => record?.status === 'active'));
  const count = (kind: string) =>
    active.filter(({ record }) => record && signOf(record).kind === kind).length;
  const facts = $derived(
    [
      [count('silent'), 'без занятий 4 дня и дольше'],
      [count('paused'), 'на паузе'],
      [count('studying'), 'занимается сейчас'],
    ].flatMap(([n, text]) => (n ? [`${n} ${text}`] : [])),
  );

  const close = () => router.back({ screen: 'now' });
  /** Рядом с таблицей фокус остаётся в таблице; поверх неё — уходит в карточку. */
  let sheet = $state<HTMLElement>();
  $effect(() => {
    if (!cardId || wide.current || !desk.current) return;
    const from = document.activeElement;
    tick().then(() => sheet?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }));
    return () => {
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  });
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !cardId || !desk.current) return;
    close();
  }}
/>

{#snippet aside()}
  {#if cardId}
    {#key cardId}<StudentCard id={cardId} {stream} mentorId={route.personId} onclose={close} />{/key}
  {:else}
    <h2 class="b-h2">Ждёт тебя</h2>
    <WaitingList personId={route.personId} />
  {/if}
{/snippet}

{#if cardId && !desk.current}
  <Frame>
    <a
      class="b-link -mt-2 mb-1"
      href={hrefTo({ screen: 'now' })}
      onclick={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <ArrowLeft aria-hidden="true" /> Назад
    </a>
    {#key cardId}<StudentCard id={cardId} {stream} mentorId={route.personId} />{/key}
  </Frame>
{:else}
  <Frame aside={wide.current && stream === own ? aside : undefined} asideLabel={cardId ? 'Карточка студента' : 'Ждёт тебя'} full>
    <h1 class="b-title" tabindex="-1" data-focus>{stream.title}</h1>
    <p class="mt-1 text-muted">
      {#if stream.status === 'enrolling'}
        Набор открыт, начало {dayTitle(stream.startsOn)}.
      {:else if stream.status === 'finished'}
        Завершён{stream.finishedOn ? ` ${dayTitle(stream.finishedOn)}` : ''}.
      {:else}
        Учатся {active.length}: {facts.join(', ')}.
      {/if}
    </p>
    {#if module && people.length > 0}
      <div class="mt-2"><StreamTable {groups} {module} bind:order selected={cardId} /></div>
    {:else}
      <p class="mt-5">Пока никто не записан.</p>
    {/if}
  </Frame>
  {#if cardId && !wide.current}
    <div
      class="sheet"
      role="dialog"
      aria-label="Карточка студента"
      tabindex="-1"
      bind:this={sheet}
    >
      {#key cardId}<StudentCard id={cardId} {stream} mentorId={route.personId} onclose={close} />{/key}
    </div>
  {/if}
{/if}

<style>
  .sheet {
    position: fixed;
    z-index: 25;
    inset: var(--mock-sticky) 0 0 auto;
    width: min(26rem, 60vw);
    padding: 1.5rem 1.5rem 2rem;
    overflow-y: auto;
    border-left: 1px solid var(--line);
    background: var(--sheet);
    box-shadow: -1rem 0 2.5rem oklch(0.2 0.03 185 / 0.18);
    overscroll-behavior: contain;
  }
</style>
