<script lang="ts">
  /** Места приложения: внизу телефона, слева на компьютере. */
  import ListChecks from '@lucide/svelte/icons/list-checks';
  import RouteIcon from '@lucide/svelte/icons/route';
  import Users from '@lucide/svelte/icons/users';
  import TableIcon from '@lucide/svelte/icons/table-2';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { tasks as tasksWord } from '../shared/words.ts';
  import { type Place, placePart, placesOf, placeTitles, type Viewer } from './viewer.ts';

  const {
    viewer,
    personId,
    active,
    bottom = false,
  }: { viewer: Viewer; personId: string; active: Place; bottom?: boolean } = $props();

  const icons = { stream: TableIcon, course: RouteIcon, people: Users, tasks: ListChecks } as const;
  const places = $derived(placesOf(viewer));
  const waiting = $derived(school.tasksOf(personId).length);
</script>

<nav class={bottom ? 'bottom' : 'side'} aria-label="Места">
  <ul style:--count={places.length}>
    {#each places as place (place)}
      {const Icon = $derived(icons[place])}
      <li>
        <a href={hrefTo(placePart(place, viewer))} aria-current={place === active ? 'page' : undefined}>
          <span class="icon">
            <Icon aria-hidden="true" />
          </span>
          <span class="title">{placeTitles[place]}</span>
          {#if place === 'tasks' && waiting > 0}
            <span class="count">
              <span aria-hidden="true">{waiting}</span><span class="sr-only">, {tasksWord(waiting)}</span>
            </span>
          {/if}
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  a {
    display: flex;
    position: relative;
    align-items: center;
    color: var(--muted);
    font-family: var(--font-sign);
    font-weight: 600;
  }

  a[aria-current] {
    color: var(--ink);
    font-weight: 750;
  }

  .icon :global(svg) {
    width: 1.375rem;
    height: 1.375rem;
  }

  .count {
    min-width: 1.375rem;
    padding: 0.125rem 0.375rem;
    border-radius: 0.6875rem;
    background: var(--wait);
    color: var(--here-ink);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.125rem;
    text-align: center;
  }

  /* --- Телефон: полоса — кусок дороги, синим отмечено, где ты --- */

  .bottom {
    position: fixed;
    z-index: 30;
    inset: auto 0 0;
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--sheet);

    & ul {
      display: grid;
      grid-template-columns: repeat(var(--count), 1fr);
      border-top: 0.25rem solid var(--road);
    }

    & a {
      flex-direction: column;
      justify-content: center;
      gap: 0.125rem;
      height: 3.5rem;
      font-size: 0.9375rem;
      line-height: 1;
    }

    & a[aria-current]::before {
      position: absolute;
      top: -0.25rem;
      left: 50%;
      width: 3.25rem;
      height: 0.25rem;
      background: var(--here);
      transform: translateX(-50%);
      content: '';
    }

    & a[aria-current] .icon {
      color: var(--here-text);
    }

    & .count {
      position: absolute;
      top: 0.25rem;
      left: calc(50% + 0.375rem);
    }

    & a:focus-visible {
      outline-offset: -4px;
    }
  }

  .side {
    & a {
      gap: 0.75rem;
      min-height: 2.75rem;
      padding-inline: 1.25rem;
      font-size: 1.125rem;

      &:hover {
        color: var(--ink);
      }
    }

    & a[aria-current]::before {
      position: absolute;
      inset: 0.375rem auto 0.375rem 0;
      width: 0.3125rem;
      border-radius: 0 0.25rem 0.25rem 0;
      background: var(--here);
      content: '';
    }

    & a[aria-current] .icon {
      color: var(--here-text);
    }

    & .count {
      margin-left: auto;
    }
  }
</style>
