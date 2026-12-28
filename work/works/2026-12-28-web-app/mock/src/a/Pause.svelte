<script lang="ts">
  /** Пауза: на сколько, по какой день и сколько дней останется. */
  import Minus from '@lucide/svelte/icons/minus';
  import Plus from '@lucide/svelte/icons/plus';
  import type { StudentRecord } from '../../data/mock.types.ts';
  import { lastPauseDay, pauseNow, pauseOffer } from '../shared/pause.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import { days } from '../shared/words.ts';
  import Action from './Action.svelte';
  import Back from './Back.svelte';
  import Confirm from './Confirm.svelte';

  const { record }: { record: StudentRecord } = $props();

  const total = $derived(school.streamOf(record).idleTermDays);
  const offer = $derived(pauseOffer(record, total, school.now, school.timeZone));
  const current = $derived(pauseNow(record));

  const ready = $derived.by(() => {
    if (offer.kind === 'none') return [];
    const more = offer.kind === 'extend' ? 'Ещё неделя' : 'Неделя';
    const twoMore = offer.kind === 'extend' ? 'Ещё две недели' : 'Две недели';
    return [
      { count: 7, title: more },
      { count: 14, title: twoMore },
      { count: offer.left, title: 'Весь остаток' },
    ].filter(
      ({ count }, index, all) =>
        count <= offer.left && all.findIndex((other) => other.count === count) === index,
    );
  });

  let choice = $state<number | 'own'>(7);
  let own = $state(3);
  let asking = $state(false);

  /** На низком экране счётчик дней не должен остаться под кнопкой. */
  const reveal = (node: HTMLElement) => node.scrollIntoView({ block: 'nearest' });

  const picked = $derived(
    offer.kind === 'none' ? 0 : Math.min(choice === 'own' ? own : choice, offer.left),
  );
  const until = $derived(
    offer.kind === 'none' ? '' : dayTitle(lastPauseDay(offer, picked)),
  );
  const leftWords = (left: number) =>
    left > 0 ? `Останется ${days(left)}` : 'Дней не останется';
</script>

<svelte:head><title>Пауза — Макет школы</title></svelte:head>

<section class="a-hero flex flex-col px-(--page) pt-3 lg:pt-6" aria-label="Пауза">
  <div><Back to={{ screen: 'now' }} title="Сейчас" /></div>
  <h1
    class="mt-3 text-[2.375rem] leading-[1.08] font-semibold tracking-tight lg:text-7xl lg:leading-[1.03]"
  >
    {offer.kind === 'none'
      ? 'Паузу сейчас не взять'
      : offer.kind === 'extend'
        ? 'Продлить паузу'
        : 'Взять паузу'}
  </h1>

  {#if offer.kind === 'none'}
    <p class="mt-4 max-w-2xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
      {offer.reason === 'in-session'
        ? 'Идёт занятие. Заверши его и возвращайся.'
        : offer.reason === 'finished'
          ? 'Пауза не нужна: программа пройдена, итог поставит ментор.'
          : `Все ${days(offer.total)} паузы на этот поток взяты. Не успеваешь — напиши ментору.`}
    </p>
  {:else}
    <p class="mt-4 max-w-2xl text-xl leading-relaxed lg:mt-7 lg:text-2xl">
      {#if current}Сейчас — по {dayTitle(current.lastDay)}.{/if}
      {offer.used === 0
        ? `На весь поток есть ${days(offer.total)}.`
        : `Есть ещё ${days(offer.left)} из ${offer.total}.`}
    </p>
    <fieldset class="mt-6 max-w-2xl lg:mt-10">
      <legend class="sr-only">На сколько</legend>
      {#each ready as { count, title } (count)}
        <label class="term">
          <input
            type="radio"
            name="term"
            value={count}
            bind:group={choice}
            class="peer sr-only"
          />
          <span class="dot" aria-hidden="true"></span>
          <span class="flex-1">
            <span class="font-semibold">{title}</span>
            <span class="block text-base text-muted">
              {leftWords(offer.left - count)}
            </span>
          </span>
          <span>по {dayTitle(lastPauseDay(offer, count))}</span>
        </label>
      {/each}
      <div class="flex flex-wrap items-center gap-x-4 border-b border-line">
        <label class="term flex-1 border-b-0!">
          <input
            type="radio"
            name="term"
            value="own"
            bind:group={choice}
            class="peer sr-only"
          />
          <span class="dot" aria-hidden="true"></span>
          <span class="flex-1">
            <span class="font-semibold whitespace-nowrap">Свой срок</span>
            {#if choice === 'own'}
              <span class="block text-base text-muted">
                {leftWords(offer.left - picked)}
              </span>
            {/if}
          </span>
        </label>
        {#if choice === 'own'}
          <div class="flex scroll-mb-60 items-center gap-1 pb-3 text-lg sm:pb-0" {@attach reveal}>
            <button
              type="button"
              class="round"
              aria-label="Меньше на день"
              disabled={picked <= 1}
              onclick={() => (own = picked - 1)}
            >
              <Minus class="size-5" aria-hidden="true" />
            </button>
            <output class="min-w-20 text-center font-semibold tabular-nums">
              {days(picked)}
            </output>
            <button
              type="button"
              class="round"
              aria-label="Больше на день"
              disabled={picked >= offer.left}
              onclick={() => (own = picked + 1)}
            >
              <Plus class="size-5" aria-hidden="true" />
            </button>
          </div>
        {/if}
      </div>
    </fieldset>
    <div class="a-action a-dock">
      <Action
        class="whitespace-nowrap max-lg:w-full max-lg:px-3 max-lg:text-lg"
        onclick={() => (asking = true)}
      >
        {offer.kind === 'extend' ? 'Продлить' : 'Взять паузу'} по {until}
      </Action>
    </div>

    <Confirm
      bind:open={asking}
      title="Пауза по {until}?"
      description="{leftWords(offer.left - picked)} паузы на этот поток. Начнёшь занятие раньше — пауза закончится."
      action={offer.kind === 'extend' ? 'Продлить' : 'Взять паузу'}
      act={() => school.takePause(record, picked)}
      ondone={() => router.to({ screen: 'now' }, 'swap')}
    >
      <p class="mt-3 text-pretty text-muted">
        Пока идёт пауза, не напишем, что учёба стоит. Если она затянется, ментор
        получит одно сообщение с её последним днём.
      </p>
    </Confirm>
  {/if}
</section>

<style>
  .term {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 4.75rem;
    padding-block: 0.75rem;
    border-bottom: 1px solid var(--line);
    font-size: 1.125rem;
    cursor: pointer;
  }

  .dot {
    flex: none;
    width: 1.5rem;
    height: 1.5rem;
    border: 2px solid var(--muted);
    border-radius: 50%;
  }

  input:checked + .dot {
    border: 7px solid var(--ink);
  }

  input:focus-visible + .dot {
    outline: 3px solid var(--ink);
    outline-offset: 3px;
  }

  .round {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border: 2px solid var(--line);
    border-radius: 50%;
  }

  .round:disabled {
    opacity: 0.35;
  }
</style>
