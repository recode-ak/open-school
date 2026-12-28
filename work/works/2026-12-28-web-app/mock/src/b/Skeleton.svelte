<script lang="ts">
  /** Очертания будущего экрана, пока школа отвечает. */
  import { school } from '../shared/school.svelte.ts';
  import Frame from './Frame.svelte';
  import Road from './Road.svelte';
  import { moduleOfViewer, type Place, type Viewer } from './viewer.ts';

  const { place, viewer }: { place: Place; viewer: Viewer } = $props();

  const module = $derived(moduleOfViewer(viewer) ?? school.modules[0]);
</script>

<Frame full={place === 'stream'}>
  <p class="sr-only" role="status">Загружаем</p>
  <div class="ghost" aria-hidden="true">
    <span class="bar title"></span>
    <span class="bar line"></span>
  </div>
  {#if place === 'course' && module}
    <div class="mt-8"><Road {module} ghost /></div>
  {:else}
    <div class="ghost mt-6" aria-hidden="true">
      {#each { length: place === 'stream' ? 9 : 5 } as _, index (index)}
        <span class="row">
          <span class="bar who"></span>
          <span class="bar what" style:width="{68 - ((index * 17) % 40)}%"></span>
        </span>
      {/each}
    </div>
  {/if}
</Frame>

<style>
  .bar {
    display: block;
    border-radius: 0.25rem;
    background: var(--road);
  }

  .title {
    width: min(18rem, 70%);
    height: 1.75rem;
  }

  .line {
    width: min(26rem, 90%);
    height: 1rem;
    margin-top: 0.75rem;
  }

  .row {
    display: block;
    padding-block: 0.9375rem;
    border-bottom: 1px solid var(--line);
  }

  .who {
    width: 6rem;
    height: 1.125rem;
  }

  .what {
    height: 0.75rem;
    margin-top: 0.625rem;
  }
</style>
