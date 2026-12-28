<script lang="ts">
  /** Взять или продлить паузу: срок виден днями, остаток — сразу. */
  import type { StudentRecord } from '../../data/mock.types.ts';
  import { lastPauseDay, pauseNow, pauseOffer } from '../shared/pause.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle } from '../shared/time.ts';
  import { days as daysWord } from '../shared/words.ts';

  const { record, timeZone }: { record: StudentRecord; timeZone: string } = $props();

  const total = $derived(school.streamOf(record).idleTermDays);
  const offer = $derived(pauseOffer(record, total, school.now, timeZone));
  const left = $derived(offer.left);
  let wanted = $state(7);
  const count = $derived(Math.max(1, Math.min(wanted, left)));
  let asking = $state(false);
  let failed = $state(false);

  const quick = $derived([3, 7, 14].filter((value) => value <= left));
  const until = $derived(offer.kind === 'none' ? null : lastPauseDay(offer, count));
  const isExtending = $derived(offer.kind === 'extend');

  const change = (value: number) => {
    wanted = Math.max(1, Math.min(value, left));
    asking = false;
    failed = false;
  };
  const save = async () => {
    asking = true;
    failed = false;
    const result = await school.takePause(record, count);
    asking = false;
    if (result === 'done') router.back({ screen: 'now' });
    else failed = true;
  };
</script>

<section class="b-sign" aria-labelledby="pause-title">
  <h2 id="pause-title" class="title" tabindex="-1" data-focus>
    {isExtending ? 'Продлить паузу' : 'Взять паузу'}
  </h2>

  {#if offer.kind === 'none' || until === null}
    <p class="text">
      {#if offer.kind === 'none' && offer.reason === 'in-session'}
        Идёт занятие. Заверши его, и можно взять паузу.
      {:else if offer.kind === 'none' && offer.reason === 'finished'}
        Пауза не нужна: программа пройдена, итог поставит ментор.
      {:else}
        Все {daysWord(total)} паузы за этот поток взяты.
      {/if}
    </p>
    <a class="b-btn b-btn-main mt" href={hrefTo({ screen: 'now' })}>К дороге</a>
  {:else}
    {const now = $derived(pauseNow(record))}
    {#if now}
      <p class="text">Сейчас пауза по {dayTitle(now.lastDay)}. Новые дни пойдут следом за ней.</p>
    {:else}
      <p class="text">Начнётся сегодня. Начнёшь занятие, и пауза закончится.</p>
    {/if}

    <fieldset>
      <legend>На сколько</legend>
      <div class="quick">
        {#each quick as value (value)}
          <button
            type="button"
            class="choice"
            aria-pressed={count === value}
            onclick={() => change(value)}
          >
            {daysWord(value)}
          </button>
        {/each}
      </div>
      <div class="exact">
        <button type="button" class="round" aria-label="На день меньше" disabled={count <= 1} onclick={() => change(count - 1)}>−</button>
        <output aria-live="polite">{daysWord(count)}</output>
        <button type="button" class="round" aria-label="На день больше" disabled={count >= left} onclick={() => change(count + 1)}>+</button>
      </div>
    </fieldset>

    <div class="days" style:--total={total} aria-hidden="true">
      {#each { length: total } as _, index (index)}
        <span class={[{ used: index < offer.used, fresh: index >= offer.used && index < offer.used + count }]}></span>
      {/each}
    </div>
    <p class="text sum">
      <strong>Пауза по {dayTitle(until)}.</strong>
      Останется {daysWord(left - count)} из {total}.
    </p>
    <p class="text">
      Пока идёт пауза, не напишем, что учёба стоит. Если она затянется, ментор получит одно сообщение
      с её последним днём.
    </p>

    {#if failed}<p class="text" role="alert"><strong>Не записано, попробуй ещё раз.</strong></p>{/if}
    <div class="actions">
      <button class="b-btn b-btn-main" disabled={asking} onclick={save}>
        {isExtending ? 'Продлить' : 'Взять паузу'} по {dayTitle(until)}
      </button>
      <button class="b-btn b-btn-line" onclick={() => router.back({ screen: 'now' })}>Не надо</button>
    </div>
  {/if}
</section>

<style>
  section {
    --sign: var(--rest);
  }

  .title {
    font-family: var(--font-sign);
    font-size: 1.4375rem;
    font-weight: 750;
    line-height: 1.15;

    &:focus-visible {
      outline: none;
    }
  }

  .text {
    margin-top: 0.4375rem;
    line-height: 1.35;
  }

  .mt {
    margin-top: 0.875rem;
  }

  fieldset {
    margin-top: 0.875rem;
  }

  legend {
    font-weight: 700;
  }

  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.375rem;
  }

  .choice {
    flex: 1;
    min-height: 2.75rem;
    padding-inline: 0.75rem;
    border-radius: 0.5rem;
    box-shadow: inset 0 0 0 1.5px oklch(0.99 0.004 263 / 0.55);
    font-weight: 650;
    white-space: nowrap;

    &[aria-pressed='true'] {
      background: oklch(0.99 0.004 263);
      color: oklch(0.32 0.12 305);
    }
  }

  .exact {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.5rem;

    & output {
      font-family: var(--font-sign);
      font-size: 1.375rem;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
    }
  }

  .round {
    width: 2.875rem;
    height: 2.875rem;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px oklch(0.99 0.004 263 / 0.55);
    font-size: 1.5rem;
    line-height: 1;

    &:disabled {
      opacity: 0.45;
    }
  }

  .days {
    display: grid;
    grid-template-columns: repeat(var(--total), 1fr);
    gap: 2px;
    margin-top: 0.75rem;

    & span {
      height: 1rem;
      border-radius: 2px;
      background: oklch(0.99 0.004 263 / 0.28);
    }

    & .used {
      background: oklch(0.99 0.004 263 / 0.62);
    }

    & .fresh {
      background: oklch(0.99 0.004 263);
    }
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.625rem;
    margin-top: 0.875rem;

    & .b-btn:first-child {
      flex: 1 1 auto;
    }
  }
</style>
