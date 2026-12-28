<script lang="ts">
  /** Знак на месте ушедшего: что осталось, как вернуться и что ответил ментор. */
  import type { StudentRecord } from '../../data/mock.types.ts';
  import {
    farewell,
    leavesGroup,
    leftTitle,
    returnTerms,
    reviewsLine,
    wayBack,
  } from '../shared/leavingWords.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import { ALL_STREAMS } from './viewer.ts';

  const { record, timeZone }: { record: StudentRecord; timeZone: string } = $props();

  const stream = $derived(school.streamOf(record));
  const mentor = $derived(school.person(stream.mentorId));
  const back = $derived(school.returnOf(record));
  const fresh = $derived(school.leftToday(record));
  /** Новость дня ухода; после просьбы и ответа важнее они. */
  const showsGroup = $derived(
    fresh &&
      (back.kind === 'can-ask' || back.kind === 'enroll-again') &&
      !school.inStudentGroup(record.personId),
  );
  const reviews = $derived(back.kind === 'enroll-again' ? null : school.reviewsUntil(record));

  const day = (at: number) => dayTitle(dayOf(at, timeZone));

  let saving = $state(false);
  let failed = $state(false);
  let sign = $state<HTMLElement>();

  const ask = async () => {
    if (saving) return;
    saving = true;
    failed = false;
    const result = await school.askBack(record);
    saving = false;
    failed = result === 'not-recorded';
    if (!failed) requestAnimationFrame(() => sign?.focus({ preventScroll: true }));
  };
</script>

{#snippet askButton(text: string)}
  <p class="text">{returnTerms}</p>
  {#if failed}<p class="text" role="alert"><strong>Не записано, попробуй ещё раз.</strong></p>{/if}
  <div class="actions">
    <button class="b-btn b-btn-main" disabled={saving} onclick={ask}>{text}</button>
    {@render others()}
  </div>
{/snippet}

{#snippet others()}
  <a class="b-link" href={hrefTo(ALL_STREAMS)}>Другие потоки</a>
{/snippet}

<section
  class={['b-sign', back.kind]}
  tabindex="-1"
  aria-label={leftTitle(record.left?.cause ?? 'voluntary')}
  bind:this={sign}
>
  <p class="lead">{stream.title}</p>
  {#if back.kind === 'asked'}
    <p class="title">Просьба у ментора с {day(back.at)}</p>
    <p class="text">
      Решает {mentor?.name}. Примет — продолжишь отсюда, с того же шага. Откажет&nbsp;— напишет причину,
      попроситься можно снова.
    </p>
    <div class="actions">
      <a class="b-btn b-btn-line" href={hrefTo({ screen: 'telegram', itemId: stream.mentorId })}>
        Написать ментору
      </a>
    </div>
  {:else if back.kind === 'refused'}
    <p class="title">Ментор не принял просьбу</p>
    <blockquote>«{back.reason}»</blockquote>
    <p class="note">{mentor?.name}, {day(back.at)}</p>
    {@render askButton('Попроситься снова')}
  {:else}
    <p class="title">{leftTitle(record.left?.cause ?? 'voluntary')}</p>
    <p class="text">{farewell(back, fresh)} {wayBack(back)}</p>
    {#if back.kind === 'can-ask'}
      {@render askButton('Попроситься обратно')}
    {:else}
      <div class="actions">
        {#if back.kind === 'enroll-again'}
          <a class="b-btn b-btn-main" href={hrefTo({ screen: 'enroll', itemId: stream.id })}>
            Записаться снова
          </a>
        {/if}
        {@render others()}
      </div>
    {/if}
  {/if}
</section>

{#if showsGroup || reviews}
  <div class="under">
    {#if showsGroup}<p>{leavesGroup}</p>{/if}
    {#if reviews}<p>{reviewsLine(reviews)}</p>{/if}
  </div>
{/if}

<style>
  section {
    --sign: var(--away);
  }

  .asked {
    --sign: var(--wait);
  }

  .lead {
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.25;
  }

  .title {
    font-family: var(--font-sign);
    font-size: 1.4375rem;
    font-weight: 750;
    line-height: 1.15;
    text-wrap: balance;
  }

  .text,
  blockquote {
    margin-top: 0.4375rem;
    line-height: 1.35;
  }

  blockquote {
    font-size: 1.125rem;
  }

  .note {
    font-size: 1rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.625rem 1rem;
    margin-top: 0.9375rem;
  }

  /* Своя подложка: дорога идёт дальше под ней, а не сквозь слова. */
  .under {
    display: grid;
    gap: 0.5rem;
    margin-top: 0.5rem;
    padding: 0.75rem 1.125rem;
    border-radius: 0.75rem;
    background: var(--sheet);
    line-height: 1.35;
  }

  @media (width < 40rem) {
    .actions .b-btn {
      flex: 1 1 100%;
    }
  }
</style>
