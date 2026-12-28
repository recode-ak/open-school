<script lang="ts">
  import { school } from '../shared/school.svelte.ts';
  import Action from './Action.svelte';
</script>

<svelte:head><title>Сейчас недоступно — Макет школы</title></svelte:head>

<div class="px-(--page) pt-10 lg:pt-20">
  <h1 class="text-4xl font-semibold tracking-tight lg:text-6xl">
    Сейчас недоступно
  </h1>
  <p class="mt-5 max-w-xl text-xl text-muted">
    Школа не отвечает. Попробуй позже.
  </p>
  <Action class="mt-8 max-lg:w-full" onclick={() => school.retry()}>
    Повторить
  </Action>
</div>
