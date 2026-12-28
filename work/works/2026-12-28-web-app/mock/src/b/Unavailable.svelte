<script lang="ts">
  import { school } from '../shared/school.svelte.ts';
</script>

<section role="alert" class="py-10">
  <h1 class="b-title" tabindex="-1" data-focus>Сейчас недоступно</h1>
  <p class="mt-2 max-w-md">Школа не отвечает. Попробуй позже.</p>
  <button class="b-btn b-btn-main mt-5" onclick={() => school.retry()}>Повторить</button>
</section>
