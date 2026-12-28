<script lang="ts">
  /** Отзывы о человеке: слова, кто и когда. */
  import { school } from '../shared/school.svelte.ts';
  import { dayOf, dayTitle } from '../shared/time.ts';

  const { personId, timeZone }: { personId: string; timeZone: string } = $props();

  const reviews = $derived(school.reviewsAbout(personId));
</script>

{#if reviews.length > 0}
  <ul>
    {#each reviews as review (review.id)}
      <li class="border-b border-line py-6">
        <blockquote class="max-w-3xl text-lg leading-relaxed lg:text-xl">
          {review.text}
        </blockquote>
        <p class="mt-3 text-muted">
          {school.person(review.authorId)?.name}{review.direction ===
          'mentor_about_student'
            ? ', ментор'
            : ''}, {dayTitle(dayOf(Date.parse(review.at), timeZone))}<br />
          {school.stream(review.streamId)?.title}
        </p>
      </li>
    {/each}
  </ul>
{:else}
  <p class="mt-3 max-w-2xl text-lg text-muted">
    Отзывов пока нет. Их пишут друг о друге в неделю после итога
    или ухода.
  </p>
{/if}
