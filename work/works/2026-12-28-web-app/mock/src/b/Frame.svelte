<script lang="ts">
  /** Середина и подробное справа; на узком экране правого нет — его место решает экран. */
  import type { Snippet } from 'svelte';

  const {
    children,
    aside,
    asideLabel = 'Подробное',
    paper = false,
    full = false,
  }: {
    children: Snippet;
    aside?: Snippet;
    asideLabel?: string;
    /** Белый лист: для чтения. */
    paper?: boolean;
    /** Во всю ширину: для таблицы. */
    full?: boolean;
  } = $props();
</script>

<div class={['frame', { 'with-aside': aside, paper }]}>
  <main class={['middle', { full }]}>{@render children()}</main>
  {#if aside}
    <aside class="aside" aria-label={asideLabel}>{@render aside()}</aside>
  {/if}
</div>

<style>
  .frame {
    display: grid;
    min-width: 0;
    min-height: 100%;
  }

  .middle {
    min-width: 0;
    width: 100%;
    max-width: 44rem;
    margin-inline: auto;
    padding: 1.25rem 1rem 2.5rem;
  }

  .full {
    max-width: none;
  }

  .paper {
    background: var(--sheet);
  }

  @media (width >= 40rem) {
    .middle {
      padding-inline: 1.5rem;
    }
  }

  @media (width >= 64rem) {
    .with-aside {
      grid-template-columns: minmax(0, 1fr) 18.5rem;
    }

    .middle {
      max-width: 52rem;
      margin-inline: 0;
      padding: 1.75rem 2rem 4rem;
    }

    .middle.full {
      max-width: none;
    }

    .aside {
      position: sticky;
      top: var(--mock-sticky);
      height: calc(100dvh - var(--mock-sticky));
      overflow-y: auto;
      padding: 1.75rem 1.25rem 2rem;
      border-left: 1px solid var(--line);
      background: var(--sheet);
      overscroll-behavior: contain;
    }

    .paper .aside {
      background: var(--bg);
    }
  }

  @media (width >= 80rem) {
    .with-aside {
      grid-template-columns: minmax(0, 1fr) 23.5rem;
    }

    .aside {
      padding-inline: 1.5rem;
    }
  }
</style>
