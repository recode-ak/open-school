<script lang="ts">
  import type { RoutePart } from '../shared/route.ts';
  import Back from './Back.svelte';

  const {
    title,
    back,
    note = 'Появится в следующем показе.',
  }: { title: string; back?: RoutePart; note?: string } = $props();
</script>

<svelte:head><title>{title} — Макет школы</title></svelte:head>

<div class={['px-(--page)', back ? 'pt-3 lg:pt-6' : 'pt-10 lg:pt-20']}>
  {#if back}
    <Back to={back} title="В школу" />
  {/if}
  <h1 class={['text-4xl font-semibold tracking-tight lg:text-6xl', back && 'mt-3']}>
    {title}
  </h1>
  <p class="mt-5 text-xl text-muted">{note}</p>
</div>
