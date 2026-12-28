<script lang="ts">
  const { title }: { title: string } = $props();
</script>

<svelte:head><title>{title} — Макет школы</title></svelte:head>

<div class="px-(--page) pt-10 lg:pt-20">
  <h1 class="text-4xl font-semibold tracking-tight lg:text-6xl">{title}</h1>
  <p class="mt-5 text-xl text-muted">Появится в следующем показе.</p>
</div>
