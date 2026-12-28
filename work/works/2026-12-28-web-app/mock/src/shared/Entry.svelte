<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import { concepts } from './paths.ts';
  import { formatRoute } from './route.ts';
</script>

<svelte:head><title>Макет школы</title></svelte:head>

<main
  class="mx-auto max-w-6xl px-5 pt-10 pb-16 lg:px-10 lg:pt-20"
  style:padding-bottom="calc(env(safe-area-inset-bottom) + 4rem)"
>
  <h1 class="text-4xl font-semibold tracking-tight lg:text-6xl">
    Макет школы
  </h1>
  <p class="mt-4 max-w-2xl text-lg text-muted lg:text-xl">
    Две концепции одного приложения. Люди и даты придуманы, программа
    настоящая. Пути ниже можно пройти целиком, перезагрузка вернёт как было.
  </p>

  <div class="mt-12 grid gap-14 lg:mt-20 lg:grid-cols-[3fr_2fr] lg:gap-20">
    {#each concepts as concept (concept.id)}
      {const ready = $derived(concept.paths.filter(({ start }) => start))}
      {const later = $derived(concept.paths.filter(({ start }) => !start))}
      <section aria-labelledby="concept-{concept.id}">
        <h2
          id="concept-{concept.id}"
          class="text-2xl font-semibold tracking-tight lg:text-3xl"
        >
          {concept.letter}. {concept.title}
        </h2>
        <p class="mt-1 text-lg text-muted">«{concept.question}»</p>

        {#if concept.ready}
          <ul class="mt-6 border-b border-line">
            {#each ready as path (path.title)}
              <li class="border-t border-line">
                <a
                  class="group flex items-start gap-4 py-5"
                  href={path.start
                    ? formatRoute({
                        concept: concept.id,
                        personId: path.start.personId,
                        screen: path.start.screen,
                        stepId: null,
                        itemId: null,
                        program: false,
                      })
                    : undefined}
                >
                  <span class="min-w-0 flex-1">
                    <span class="block text-xl font-semibold lg:text-2xl">
                      {path.title}
                      <span class="font-normal text-muted">— {path.who}</span>
                    </span>
                    <span class="mt-1 block text-muted">{path.hint}</span>
                  </span>
                  <ArrowRight
                    class="mt-1 size-6 shrink-0 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </a>
              </li>
            {/each}
          </ul>
          <h3 class="mt-8 font-medium text-muted">В следующем показе</h3>
          <ul class="mt-2 space-y-1.5 text-muted">
            {#each later as path (path.title)}
              <li>{path.title} — {path.who}</li>
            {/each}
          </ul>
        {:else}
          <p class="mt-6 border-t border-line pt-5 text-lg text-muted">
            Готовится.
          </p>
        {/if}
      </section>
    {/each}
  </div>
</main>
