<script lang="ts">
  /** Анкета: вопрос мелко, ответ крупно. */
  import type { QuestionnaireAnswer } from '../../data/mock.types.ts';

  const { answers }: { answers: readonly QuestionnaireAnswer[] } = $props();
</script>

<dl class="a-facts">
  {#each answers as { question, answer } (question)}
    <div class="lg:grid-cols-[20rem_1fr]! lg:gap-x-8">
      <dt class="text-base! lg:text-lg!">{question}</dt>
      <dd class={answer ? '' : 'text-muted'}>{answer || 'Без ответа'}</dd>
    </div>
  {/each}
</dl>
