<script lang="ts">
  /** Покинуть учёбу — на том же месте дороги: что будет, и рядом на равных пауза. */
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

  const { record, timeZone }: { record: StudentRecord; timeZone: string } = $props();

  const stream = $derived(school.streamOf(record));
  /** До начала потока паузы нет: брать её не от чего. */
  const pause = $derived(
    record.status === 'enrolled'
      ? null
      : pauseInstead(pauseOffer(record, stream.idleTermDays, school.now, timeZone)),
  );
  const hasSession = $derived(
    record.status === 'active' &&
      ['in-session', 'returnable'].includes(school.studyOf(record).kind),
  );
  let saving = $state(false);
  let failed = $state(false);

  const leave = async () => {
    if (saving) return;
    saving = true;
    failed = false;
    const result = await school.leave(record);
    saving = false;
    if (result === 'done') router.to({ screen: 'now' }, 'swap');
    else failed = true;
  };

  /** Пауза встаёт на место этого знака: с неё уходят туда, откуда пришли, а не к вопросу об уходе. */
  const toPause = (event: MouseEvent) => {
    event.preventDefault();
    router.to({ screen: 'pause' }, 'swap');
  };
</script>

<section class="b-sign" aria-labelledby="leave-title">
  <p class="lead">{stream.title}</p>
  <h2 id="leave-title" class="title" tabindex="-1" data-focus>{leaveTitle}</h2>
  <p class="text">
    {pause ? leaveEffect : leaveEffectEnrolled}
    {#if hasSession}{leaveSession}{/if}
  </p>

  {#if failed}<p class="text" role="alert"><strong>Не записано, попробуй ещё раз.</strong></p>{/if}
  <div class="ways">
    <div>
      <button class="b-btn b-btn-line" disabled={saving} onclick={leave}>Покинуть учёбу</button>
      {#if pause}<p class="note">{leaveNote}</p>{/if}
    </div>
    {#if pause}
      <div>
        {#if pause.action}
          <a class="b-btn b-btn-line" href={hrefTo({ screen: 'pause' })} onclick={toPause}>
            {pause.action}
          </a>
        {/if}
        <p class="note">{pause.note}</p>
      </div>
    {/if}
  </div>
  <button class="b-link" onclick={() => router.back({ screen: 'now' })}>Не надо</button>
</section>

<style>
  section {
    --sign: var(--away);
    container-type: inline-size;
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

    &:focus-visible {
      outline: none;
    }
  }

  .text {
    margin-top: 0.4375rem;
    line-height: 1.35;
  }

  /* Два пути одной ширины и одного вида: школа никуда не подталкивает. */
  .ways {
    display: grid;
    gap: 0.875rem 1.25rem;
    margin-block: 0.9375rem 0.375rem;

    & .b-btn {
      width: 100%;
    }
  }

  @container (width >= 27rem) {
    .ways {
      grid-template-columns: 1fr 1fr;
    }
  }

  .note {
    margin-top: 0.4375rem;
    font-size: 1rem;
    line-height: 1.35;
  }
</style>
