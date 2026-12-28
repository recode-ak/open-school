<script lang="ts">
  /** Человек в users: имя и «о себе» — свои, остальное рассказывают приложения. */
  import '@fontsource-variable/sofia-sans-semi-condensed';
  import { onMount, untrack } from 'svelte';
  import type { Person } from '../../data/mock.types.ts';
  import type { Route } from '../shared/route.ts';
  import { router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { unbroken } from '../shared/words.ts';
  import { answerOf } from './answers.ts';
  import { apps } from './apps.ts';
  import Card from './Card.svelte';
  import { usersPage } from './page.svelte.ts';
  import type { Viewer } from './place.types.ts';

  const { route, person }: { route: Route; person: Person } = $props();

  untrack(() => school.enter(route.personId));

  $effect.pre(() => {
    void route;
    untrack(() => usersPage.open(person.id, route.personId, router.entry));
  });

  const viewer = $derived<Viewer>({
    id: route.personId,
    timeZone: school.person(route.personId)?.timeZone ?? school.timeZone,
    now: school.now,
  });

  let name: HTMLElement;
  onMount(() => name.focus({ preventScroll: true }));
</script>

<svelte:head><title>{person.name} — users</title></svelte:head>

<main>
  <div class="field">
    <div class="top">
      <p class="mark">users</p>
      <p class="idea"><b>Замысел:</b> такого в users ещё нет</p>
    </div>
    <h1 tabindex="-1" bind:this={name}>{person.name}</h1>
    <h2>О себе</h2>
    <p class="about">{unbroken(person.about ?? 'Не заполнено.')}</p>
  </div>

  <div class="told">
    <h2>Что рассказывают приложения</h2>
    <div class="cards">
      {#each apps as app (app.id)}
        <Card
          {app}
          reply={answerOf(app.id, usersPage.replies, person.id, viewer)}
          loading={usersPage.loading[app.id]}
          onretry={() => usersPage.retry(app.id)}
        />
      {/each}
    </div>
  </div>
</main>

<style>
  .field {
    padding: 1rem var(--page) 2.25rem;
    background: var(--field);
    color: var(--field-ink);

    & h2 {
      color: var(--field-muted);
    }
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 0.75rem;
  }

  .mark {
    font-family: var(--font-poster);
    font-size: 1.5rem;
    font-weight: 800;
    line-height: 1.2;
  }

  /* Рамка пунктиром, как у пустого места: этого пока нет. */
  .idea {
    padding: 0.25rem 0.625rem;
    border: 2px dashed var(--field-slot);
    border-radius: 0.5rem;
    font-size: 0.875rem;
  }

  h1 {
    margin-block: 1.75rem 1rem;
    font-family: var(--font-poster);
    font-size: 5.5rem;
    font-weight: 800;
    line-height: 0.95;
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;

    &:focus {
      outline: none;
    }
  }

  .about {
    margin-top: 0.25rem;
    font-size: 1.125rem;
    line-height: 1.5;
  }

  .told {
    padding: 1.75rem var(--page) calc(2.5rem + env(safe-area-inset-bottom));

    & > h2 {
      margin-bottom: 1rem;
      font-family: var(--font-poster);
      font-size: 1.5rem;
      font-weight: 700;
      line-height: 1.2;
    }
  }

  .cards {
    display: grid;
    gap: 1rem;
  }

  @media (width >= 64rem) {
    main {
      display: grid;
      grid-template-columns: 21rem minmax(0, 1fr);
      min-height: calc(100vh - var(--mock-sticky));
    }

    .field {
      position: sticky;
      top: var(--mock-sticky);
      height: calc(100vh - var(--mock-sticky));
      padding-block: 1.75rem;
      overflow-y: auto;
    }

    h1 {
      margin-block: 3.5rem 1.5rem;
      font-size: 6rem;
    }

    .told {
      padding-block: 1.75rem 3rem;
    }
  }

  @media (width >= 80rem) {
    main {
      grid-template-columns: 26rem minmax(0, 1fr);
    }

    h1 {
      font-size: 7rem;
    }

    /* Первое приложение — во всю высоту, остальные — столбцом рядом. */
    .cards {
      grid-template-columns: minmax(0, 5fr) minmax(0, 4fr);
      grid-template-rows: auto 1fr;
      gap: 1.25rem;

      & > :global(:first-child) {
        grid-row: 1 / 3;
      }

      & > :global(:last-child) {
        align-self: start;
      }
    }
  }
</style>
