<script lang="ts">
  /** Кто рядом: ментор и группа. */
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import type { Route } from '../shared/route.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { signOf, signText } from '../shared/stream.ts';
  import { unbroken } from '../shared/words.ts';
  import Frame from './Frame.svelte';
  import PersonView from './PersonView.svelte';
  import { wide } from './screen.svelte.ts';
  import StateSign from './StateSign.svelte';
  import { toneOf } from './tone.ts';
  import type { Viewer } from './viewer.ts';

  const { route, viewer }: { route: Route; viewer: Viewer } = $props();

  const personId = $derived(route.personId);

  const stream = $derived.by(() => {
    if (viewer.kind === 'mentor') return viewer.stream;
    if (viewer.kind === 'student' || viewer.kind === 'enrolled' || viewer.kind === 'left')
      return school.streamOf(viewer.record);
    if (viewer.kind === 'applicant') return school.stream(viewer.request.streamId);
    return school.streams.find(({ status }) => status === 'running') ?? null;
  });
  const mentor = $derived(school.person(stream?.mentorId ?? ''));
  /** По имени: порядок ничего не говорит о том, кто впереди. */
  const group = $derived(
    stream
      ? Object.values(school.groupsOf(stream))
          .flat()
          .flatMap(({ record, personId: id }) => {
            const person = school.person(id);
            return record && person && ['active', 'enrolled'].includes(record.status)
              ? [{ person, sign: signOf(record), isEnrolled: record.status === 'enrolled' }]
              : [];
          })
          .toSorted((a, b) => a.person.name.localeCompare(b.person.name, 'ru'))
      : [],
  );

  /** Рядом со списком — выбранный, а пока не выбран — ментор: он тут главный для новичка. */
  const chosen = $derived(route.itemId ?? (viewer.kind === 'mentor' ? null : (mentor?.id ?? null)));
</script>

{#snippet person()}
  {#key chosen}<PersonView id={chosen} {personId} />{/key}
{/snippet}

{#if route.itemId && !wide.current}
  <Frame>
    <a
      class="b-link -mt-2 mb-1"
      href={hrefTo({ screen: 'people' })}
      onclick={(event) => {
        event.preventDefault();
        router.back({ screen: 'people' });
      }}
    >
      <ArrowLeft aria-hidden="true" /> Назад
    </a>
    {@render person()}
  </Frame>
{:else}
<Frame aside={wide.current && chosen ? person : undefined} asideLabel="Человек">
  <h1 class="b-title" tabindex="-1" data-focus>Люди</h1>
  {#if stream}<p class="mt-1 text-muted">{stream.title}</p>{/if}

  {#if mentor && viewer.kind !== 'mentor'}
    <a
      class="person lead"
      href={hrefTo({ screen: 'person', itemId: mentor.id })}
      aria-current={wide.current && chosen === mentor.id ? 'true' : undefined}
    >
      <span class="face" aria-hidden="true">{mentor.name.slice(0, 1)}</span>
      <span class="min-w-0">
        <span class="who">{mentor.name}</span><span class="role">ментор</span>
        {#if mentor.about && !wide.current}<span class="about">{unbroken(mentor.about)}</span>{/if}
      </span>
    </a>
  {/if}

  <h2 class="b-h2 mt-6">Группа <span class="font-semibold text-muted">{group.length}</span></h2>
  <ul class="group">
    {#each group as { person, sign, isEnrolled } (person.id)}
      <li>
        <a
          class="person"
          href={hrefTo({ screen: 'person', itemId: person.id })}
          aria-current={wide.current && chosen === person.id ? 'true' : undefined}
        >
          <span class="face" aria-hidden="true">{person.name.slice(0, 1)}</span>
          <span class="min-w-0">
            <span class="who">{person.name}</span>{#if person.id === personId}<span class="role">это ты</span>{:else if person.id === stream?.captainId}<span class="role">капитан</span>{/if}
            <span class="block">
              {#if isEnrolled}Записан в поток{:else}<StateSign tone={toneOf(sign)} text={signText(sign, school.now, school.timeZone)} />{/if}
            </span>
          </span>
        </a>
      </li>
    {:else}
      <li class="text-muted">Пока никто не записан.</li>
    {/each}
  </ul>
</Frame>
{/if}

<style>
  .person {
    display: flex;
    align-items: flex-start;
    gap: 0.875rem;
    padding-block: 0.625rem;
    line-height: 1.35;

    &[aria-current] {
      margin-inline: -0.625rem;
      padding-inline: 0.625rem;
      border-radius: 0.5rem;
      background: color-mix(in oklab, var(--here) 13%, var(--bg));
    }

    &:hover .who {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .lead {
    margin-top: 0.75rem;

    @media (width >= 80rem) {
      align-items: center;
    }
  }

  .face {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    background: var(--road);
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 750;
  }

  .who {
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 700;
  }

  .role {
    margin-left: 0.5rem;
    color: var(--muted);
  }

  .about {
    display: block;
    max-width: 36rem;
  }

  .group {
    display: grid;
    margin-top: 0.25rem;
    column-gap: 2rem;

    @media (width >= 40rem) {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
