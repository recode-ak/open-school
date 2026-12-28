<script lang="ts">
  /** Поток у дороги: когда идёт, кто ведёт и как в него попасть. */
  import type { Stream } from '../../data/mock.types.ts';
  import { leftTitle } from '../shared/leavingWords.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';
  import type { Viewer } from './viewer.ts';

  const { stream, viewer }: { stream: Stream; viewer: Viewer } = $props();

  const mentor = $derived(school.person(stream.mentorId));
  const isMine = $derived(
    (viewer.kind === 'enrolled' || viewer.kind === 'student') &&
      viewer.record.streamId === stream.id,
  );
  /** Мой бывший поток: обратно — просьбой или записью заново. */
  const back = $derived(
    viewer.kind === 'left' && viewer.record.streamId === stream.id
      ? school.returnOf(viewer.record)
      : null,
  );
  const canEnroll = $derived(
    viewer.kind !== 'left' || school.canEnroll(viewer.record.personId, stream),
  );
  const isAsked = $derived(
    viewer.kind === 'applicant' && viewer.request.streamId === stream.id,
  );
</script>

<section class={stream.status} aria-labelledby="stream-{stream.id}">
  <h3 id="stream-{stream.id}" class="b-h2">{stream.title}</h3>
  <p class="when">
    {#if stream.status === 'enrolling'}
      Набор открыт, начало {dayTitle(stream.startsOn)}
    {:else if stream.status === 'running'}
      Идёт с {dayTitle(stream.startsOn)}
    {:else}
      Завершён {stream.finishedOn ? dayTitle(stream.finishedOn) : ''}
    {/if}
  </p>
  {#if mentor}
    <p class="who">
      Ведёт <a class="b-link" href={hrefTo({ screen: 'person', itemId: mentor.id })}>{mentor.name}</a>
    </p>
  {/if}

  {#if isMine}
    <p class="mine">
      Ты в потоке{stream.status === 'enrolling' ? `, начало ${dayTitle(stream.startsOn)}` : ''}.
    </p>
    {#if viewer.kind === 'enrolled'}
      <a class="b-link quiet" href={hrefTo({ screen: 'leave' })}>Покинуть учёбу</a>
    {/if}
  {:else if viewer.kind === 'left' && back && back.kind !== 'enroll-again'}
    <p class="note">
      {back.kind === 'asked'
        ? 'Твоя просьба вернуться ждёт решения.'
        : `${leftTitle(viewer.record.left?.cause ?? 'voluntary')} в этом потоке.`}
    </p>
    {#if back.kind === 'can-ask' || back.kind === 'refused'}
      <a class="b-btn b-btn-line" href={hrefTo({ screen: 'now' })}>
        {back.kind === 'refused' ? 'Попроситься снова' : 'Попроситься обратно'}
      </a>
    {/if}
  {:else if isAsked && viewer.kind === 'applicant'}
    <p class="mine">
      Заявка у ментора с {dayTitle(dayOf(Date.parse(viewer.request.requestedAt), school.timeZone))}.
    </p>
  {:else if stream.status === 'enrolling' && canEnroll}
    <p class="note">Запишешься — и ты сразу в потоке.</p>
    <a class="b-btn b-btn-main" href={hrefTo({ screen: 'enroll', itemId: stream.id })}>
      {back ? 'Записаться снова' : 'Записаться'}
    </a>
  {:else if stream.status === 'running' && canEnroll}
    <p class="note">Поток уже идёт, поэтому решает ментор.</p>
    <a class="b-btn b-btn-line" href={hrefTo({ screen: 'enroll', itemId: stream.id })}>
      Попроситься в поток
    </a>
  {/if}
</section>

<style>
  section {
    position: relative;
    padding-left: 1.25rem;
  }

  /* Край карточки — кусок дороги: сплошной у идущего, прерывистый у набора. */
  section::before {
    position: absolute;
    inset: 0.25rem auto 0.25rem 0;
    width: 0.5rem;
    border-radius: 0.25rem;
    background: var(--done);
    content: '';
  }

  .enrolling::before {
    background: repeating-linear-gradient(var(--here) 0 0.75rem, transparent 0.75rem 1.125rem);
  }

  .finished::before {
    background: var(--road);
  }

  .when {
    margin-top: 0.125rem;
    font-weight: 600;
  }

  .who {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    margin-block: -0.25rem;
  }

  .note {
    margin-bottom: 0.625rem;
    color: var(--muted);
  }

  .mine {
    margin-top: 0.25rem;
    color: var(--done-ink);
    font-weight: 700;
  }

  .quiet {
    color: var(--muted);
  }

  @media (width < 40rem) {
    .b-btn {
      width: 100%;
    }
  }
</style>
