<script lang="ts">
  /** Покинуть учёбу: что будет, и рядом на равных — пауза. Экран и есть подтверждение. */
  import type { StudentRecord } from '../../data/mock.types.ts';
  import {
    leaveEffect,
    leaveEffectEnrolled,
    leaveNote,
    leaveSession,
    leaveTitle,
    pauseInstead,
  } from '../shared/leavingWords.ts';
  import { pauseOffer } from '../shared/pause.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import Back from './Back.svelte';
  import Choice from './Choice.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const { record }: { record: StudentRecord } = $props();

  const stream = $derived(school.streamOf(record));
  /** До начала потока паузы нет: брать её не от чего. */
  const pause = $derived(
    record.status === 'enrolled'
      ? null
      : pauseInstead(
          pauseOffer(record, stream.idleTermDays, school.now, school.timeZone),
        ),
  );
  const hasSession = $derived(
    record.status === 'active' &&
      ['in-session', 'returnable'].includes(school.studyOf(record).kind),
  );

  let state = $state<'idle' | 'sending' | 'not-recorded'>('idle');

  const leave = async () => {
    if (state === 'sending') return;
    state = 'sending';
    const result = await school.leave(record);
    state = result === 'done' ? 'idle' : 'not-recorded';
    if (result === 'done') router.to({ screen: 'now' }, 'swap');
  };
</script>

<svelte:head><title>Покинуть учёбу — Макет школы</title></svelte:head>

<section
  class="a-hero flex flex-col px-(--page) pt-3 lg:pt-6 lg:pb-24"
  aria-label="Покинуть учёбу"
>
  <div><Back to={{ screen: 'now' }} title="Сейчас" /></div>
  <p class="mt-3 text-lg text-muted">{stream.title}</p>
  <h1
    class="mt-1 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:mt-4 lg:text-7xl lg:leading-[1.03]"
  >
    {leaveTitle}
  </h1>
  <p class="mt-4 max-w-2xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
    {pause ? leaveEffect : leaveEffectEnrolled}
    {#if hasSession}{leaveSession}{/if}
  </p>

  <div class="a-action items-start!">
    {#if state === 'not-recorded'}
      <div class="basis-full"><NotRecorded /></div>
    {/if}
    <div class="w-full lg:w-[21rem]">
      <Choice class="w-full" busy={state === 'sending'} onclick={leave}>
        Покинуть учёбу
      </Choice>
      {#if pause}
        <p class="mt-2.5 text-lg text-muted">{leaveNote}</p>
      {/if}
    </div>
    {#if pause}
      <div class="w-full max-lg:mt-3 lg:w-[21rem]">
        {#if pause.action}
          <Choice class="w-full" href={hrefTo({ screen: 'pause' })}>
            {pause.action}
          </Choice>
        {/if}
        <p class={['text-lg text-muted', pause.action ? 'mt-2.5' : 'lg:pt-4']}>
          {pause.note}
        </p>
      </div>
    {/if}
  </div>
</section>
