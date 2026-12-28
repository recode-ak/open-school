<script lang="ts">
  /** Потоки школы — тому, кто ещё не учится. */
  import type { Route } from '../shared/route.ts';
  import { school } from '../shared/school.svelte.ts';
  import Frame from './Frame.svelte';
  import StreamCard from './StreamCard.svelte';
  import type { Viewer } from './viewer.ts';

  const { route, viewer }: { route: Route; viewer: Viewer } = $props();

  const rank = { enrolling: 0, running: 1, finished: 2 } as const;
  const one = $derived(school.stream(route.itemId));
  const streams = $derived(
    (one ? [one] : school.streams)
      .toSorted((a, b) => rank[a.status] - rank[b.status]),
  );
</script>

<Frame>
  <h1 class="b-title" tabindex="-1" data-focus>Потоки</h1>
  <p class="mt-1.5">
    Поток — группа, которая вместе проходит один модуль. Набор открыт — записываешься сразу. Поток уже
    идёт — решает ментор.
  </p>
  <div class="mt-6 space-y-8">
    {#each streams as stream (stream.id)}<StreamCard {stream} {viewer} />{/each}
  </div>
</Frame>
