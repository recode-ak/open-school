<script lang="ts">
  /** Запись в поток. Вход нарисован; анкету школа спрашивает раньше, не здесь. */
  import X from '@lucide/svelte/icons/x';
  import type { Person, Stream } from '../../data/mock.types.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import Action from './Action.svelte';
  import NotRecorded from './NotRecorded.svelte';

  const { person, stream }: { person: Person; stream: Stream } = $props();

  const guest = $derived(school.isGuest(person.id));
  const joinsNow = $derived(stream.status === 'enrolling');
  const mentor = $derived(school.person(stream.mentorId));

  let status = $state<'idle' | 'sending' | 'not-recorded'>('idle');

  /** Вход и запись — одно нажатие: человек уже сказал, чего хочет. */
  const submit = async () => {
    if (status === 'sending') return;
    status = 'sending';
    if (guest) school.signIn();
    const result = await school.enroll(person.id, stream, []);
    status = result === 'done' ? 'idle' : 'not-recorded';
    if (result === 'done') router.to({ screen: 'now' }, 'swap');
  };
</script>

<svelte:head><title>Запись — Макет школы</title></svelte:head>

<main
  class="mx-auto flex max-w-xl flex-col px-(--page) pt-2 lg:pt-10 lg:pb-20"
  style:min-height="calc(100svh - 2.75rem)"
  style:--tabs="0rem"
>
  <div class="flex items-center justify-between gap-4">
    <p class="text-lg text-muted">{stream.title}</p>
    <button
      type="button"
      class="-mr-3 grid size-12 shrink-0 place-items-center rounded-lg hover:bg-surface"
      aria-label="Закрыть запись"
      onclick={() => router.back({ screen: 'now' })}
    >
      <X class="size-6" aria-hidden="true" />
    </button>
  </div>

  <h1
    class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:text-6xl"
  >
    {guest
      ? 'Войди через Telegram'
      : joinsNow
        ? 'Записаться в поток'
        : 'Попроситься в поток'}
  </h1>
  <p class="mt-4 text-xl leading-relaxed">
    {joinsNow
      ? `Сразу попадёшь в поток. Начало ${dayTitle(stream.startsOn)}, ведёт ${mentor?.name}.`
      : `Поток уже идёт, поэтому решает ${mentor?.name}. Ответ придёт в Telegram.`}
  </p>
  <div
    class="mt-8 flex items-center gap-4 rounded-3xl border-2 border-dashed border-line p-5"
  >
    <span
      class="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-xl font-semibold"
      aria-hidden="true">{person.name.charAt(0)}</span
    >
    <p>
      <span class="text-xl font-semibold">{person.name}</span><br />
      <span class="font-mono text-sm text-muted">
        {guest ? 'Макет: входа нет, ничего вводить не нужно' : 'Макет: вход уже нарисован'}
      </span>
    </p>
  </div>
  <div class="a-action pb-4">
    {#if status === 'not-recorded'}
      <div class="basis-full"><NotRecorded /></div>
    {/if}
    <Action class="w-full" busy={status === 'sending'} onclick={submit}>
      {guest ? 'Войти и ' : ''}{joinsNow
        ? guest
          ? 'записаться'
          : 'Записаться'
        : guest
          ? 'отправить заявку'
          : 'Отправить заявку'}
    </Action>
  </div>
</main>
