<script lang="ts">
  /** Что ждёт решения ментора — у самого студента, рядом с его прогрессом. */
  import type { ModuleOutcome, Task } from '../../data/mock.types.ts';
  import { hrefTo } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { outcomeTitles } from '../shared/stream.ts';
  import type { Decision } from '../shared/tasks.ts';
  import { dayOf, dayTitle, dayWords } from '../shared/time.ts';
  import { tasks as tasksWord, unbroken } from '../shared/words.ts';
  import { taskAbout } from './task.ts';

  const {
    task,
    personId,
    mentorId,
    timeZone,
    from,
  }: {
    /** `null` — решено или решать нечего. */
    task: Task | null;
    personId: string;
    mentorId: string;
    timeZone: string;
    from: 'student' | 'tasks';
  } = $props();

  const name = $derived(school.person(personId)?.name ?? '');
  const record = $derived(task && 'recordId' in task ? school.record(task.recordId) : null);
  const request = $derived(task && 'requestId' in task ? school.request(task.requestId) : null);
  const decided = $derived(school.decided.findLast((one) => one.personId === personId));
  const rest = $derived(school.tasksOf(mentorId));
  const next = $derived(rest.find(({ id }) => id !== task?.id));

  let picked = $state<ModuleOutcome | null>(null);
  let declining = $state(false);
  let reason = $state('');
  let reasonMissing = $state(false);
  let saving = $state(false);
  let failed = $state(false);
  let result = $state<HTMLElement>();

  const outcomes = {
    advanced: 'Модуль освоен, можно идти дальше.',
    not_advanced: 'Дальше — после повторного прохождения модуля.',
    // Итог ставят, когда программа пройдена: пояснять «не до конца» здесь нечего.
    unfinished: null,
  } as const satisfies Record<ModuleOutcome, string | null>;
  const openedOn = $derived(
    task ? dayWords(Date.parse(task.openedAt), school.now, timeZone) : '',
  );

  const save = async (decision: Decision) => {
    if (!task || saving) return;
    saving = true;
    failed = false;
    const done = await school.decide(task, decision);
    saving = false;
    if (done === 'not-recorded') {
      failed = true;
      return;
    }
    declining = false;
    requestAnimationFrame(() => result?.focus());
  };
  const decline = () => {
    reasonMissing = !reason.trim();
    if (!reasonMissing) save({ kind: 'decline', reason });
  };
</script>

{#snippet failure()}
  {#if failed}
    <p role="alert" class="mt-2.5 font-semibold text-stop-text">Не записано, попробуй ещё раз</p>
  {/if}
{/snippet}

{#snippet decliner(accept: string)}
  {#if declining}
    <label class="mt-3 block">
      <span class="font-semibold">Причина отказа</span>
      <span class="block text-muted">{name} прочитает её в сообщении.</span>
      <!-- svelte-ignore a11y_autofocus -->
      <textarea
        class="b-field mt-1.5"
        rows="3"
        autofocus
        bind:value={reason}
        aria-invalid={reasonMissing}
        aria-describedby={reasonMissing ? 'reason-missing' : undefined}
        oninput={() => (reasonMissing = false)}
      ></textarea>
    </label>
    {#if reasonMissing}
      <p id="reason-missing" role="alert" class="mt-1 font-semibold text-stop-text">Напиши причину</p>
    {/if}
    <div class="buttons">
      <button class="b-btn b-btn-main" disabled={saving} onclick={decline}>Отказать</button>
      <button class="b-btn b-btn-line" onclick={() => (declining = false)}>Не отказывать</button>
    </div>
  {:else}
    <div class="buttons">
      <button class="b-btn b-btn-main" disabled={saving} onclick={() => save({ kind: 'accept' })}>
        {accept}
      </button>
      <button class="b-btn b-btn-line" onclick={() => (declining = true)}>Отказать</button>
    </div>
  {/if}
  {@render failure()}
{/snippet}

{#if task}
  <section class="box" aria-label="Ждёт решения">
    <p class="head">{taskAbout(task).title}</p>

    {#if task.kind === 'outcome-due'}
      <p class="text-muted">Программа пройдена {openedOn}. Какой итог модуля?</p>
      <fieldset class="mt-2">
        <legend class="sr-only">Итог модуля</legend>
        {#each Object.entries(outcomes) as [value, note] (value)}
          <label class="option">
            <input type="radio" name="outcome" {value} bind:group={picked} />
            <span>
              <span class="font-semibold">{outcomeTitles[value as ModuleOutcome]}</span>
              {#if note}<span class="block text-muted">{note}</span>{/if}
            </span>
          </label>
        {/each}
      </fieldset>
      {#if picked}
        {const outcome = $derived(picked)}
        <p class="mt-2">
          {name} сразу получит сообщение с итогом «{outcomeTitles[outcome]}». Итог потом можно сменить.
        </p>
        <div class="buttons">
          <button class="b-btn b-btn-main" disabled={saving} onclick={() => save({ kind: 'outcome', outcome })}>
            Поставить итог
          </button>
          <button class="b-btn b-btn-line" onclick={() => (picked = null)}>Не сейчас</button>
        </div>
      {/if}
      {@render failure()}
    {:else if task.kind === 'student-idle'}
      <p>Рекомендую связаться и спросить, как дела и нужна ли помощь.</p>
      {#if record?.idle}
        <p class="mt-1 text-muted">
          Запись «перестал учиться»: {dayTitle(record.idle.lapsesOn)}.
        </p>
      {/if}
      <div class="buttons">
        <a class="b-btn b-btn-main" href={hrefTo({ screen: 'telegram', itemId: personId })}>Написать</a>
      </div>
      <p class="mt-3.5 font-semibold">Напомнить позже</p>
      <p class="text-muted">
        Студенту придёт сообщение, что ты знаешь о простое. Запись «перестал учиться» напоминание не
        сдвигает. Не до учёбы — предложи паузу.
      </p>
      <div class="buttons tight">
        <button class="b-btn b-btn-line" disabled={saving} onclick={() => save({ kind: 'remind', days: 7 })}>Через неделю</button>
        <button class="b-btn b-btn-line" disabled={saving} onclick={() => save({ kind: 'remind', days: 14 })}>Через две</button>
        <button class="b-btn b-btn-line" disabled={saving} onclick={() => save({ kind: 'remind', days: null })}>Не напоминать</button>
      </div>
      {@render failure()}
    {:else if task.kind === 'return-request'}
      <p>
        {name} просит вернуть его в поток, просьба пришла {openedOn}.
        {#if record?.left}
          {record.left.cause === 'voluntary' ? 'Покинул учёбу сам' : 'Запись «перестал учиться»'}:
          {dayTitle(dayOf(Date.parse(record.left.at), timeZone))}.
        {/if}
        Вернётся на то же место в программе.
      </p>
      {#if task.message}<blockquote class="mt-1">{task.message}</blockquote>{/if}
      {@render decliner('Вернуть в поток')}
    {:else if task.kind === 'enrollment-request'}
      <p>Просится в поток {openedOn}. Поток уже идёт, начнёт с первого урока.</p>
      {#if request?.questionnaire}
        <dl class="answers">
          {#each request.questionnaire.toReversed() as { question, answer } (question)}
            <dt>{unbroken(question)}</dt>
            <dd>{unbroken(answer)}</dd>
          {/each}
        </dl>
      {/if}
      {@render decliner('Принять в поток')}
    {/if}
  </section>
{:else if decided}
  <section class="box settled" aria-label="Решено" tabindex="-1" bind:this={result}>
    <p class="head">Решено: {decided.text}</p>
    {#if next}
      {const about = $derived(taskAbout(next))}
      <p class="text-muted">Осталось: {tasksWord(rest.length)}.</p>
      <a class="b-btn b-btn-main mt-3" href={hrefTo({ screen: from, itemId: about.cardId })}>
        Дальше: {about.name}, {about.short}
      </a>
    {:else}
      <p class="text-muted">Все задачи разобраны.</p>
      <a class="b-link" href={hrefTo({ screen: 'now' })}>Ко всему потоку</a>
    {/if}
  </section>
{/if}

<style>
  .box {
    padding: 0.875rem 1rem 1rem;
    border-radius: 0.75rem;
    background: color-mix(in oklab, var(--wait) 13%, var(--sheet));
    line-height: 1.4;

    &:focus-visible {
      outline: none;
    }
  }

  .settled {
    background: color-mix(in oklab, var(--done) 14%, var(--sheet));
  }

  .head {
    margin-bottom: 0.25rem;
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 750;
    line-height: 1.2;
  }

  .settled .head {
    color: var(--done-ink);
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.75rem;

    & .b-btn-main {
      flex: 1 1 auto;
    }
  }

  .tight {
    margin-top: 0.375rem;

    & .b-btn {
      flex: 1 1 auto;
      padding-inline: 0.75rem;
      white-space: nowrap;
    }
  }

  .option {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0.5rem 0;
    cursor: pointer;

    & input {
      flex: none;
      width: 1.375rem;
      height: 1.375rem;
      margin-top: 0.0625rem;
      accent-color: var(--here);
    }
  }

  .option + .option {
    border-top: 1px solid color-mix(in oklab, var(--wait) 28%, var(--sheet));
  }

  .answers {
    margin-top: 0.75rem;

    & dt {
      color: var(--muted);
      font-size: 1rem;
      line-height: 1.3;
    }

    & dd {
      margin-bottom: 0.625rem;
    }
  }
</style>
