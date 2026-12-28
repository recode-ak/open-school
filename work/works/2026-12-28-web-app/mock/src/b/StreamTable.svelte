<script lang="ts">
  /** Все студенты потока: на широком — таблица, на узком — список. */
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import type { ModuleInfo } from '../../data/mock.types.ts';
  import { hrefTo, router } from '../shared/router.svelte.ts';
  import { school } from '../shared/school.svelte.ts';
  import { dayTitle, dayWords } from '../shared/time.ts';
  import DayDots from './DayDots.svelte';
  import MiniRoad from './MiniRoad.svelte';
  import { type Column, DAYS_SHOWN, firstUp, type Order, type Row, type RowGroup } from './rows.ts';
  import { desk } from './screen.svelte.ts';
  import StateSign from './StateSign.svelte';
  import { taskAbout } from './task.ts';
  import { stateText, toneOf } from './tone.ts';

  let {
    groups,
    module,
    order = $bindable(),
    selected,
  }: {
    groups: readonly RowGroup[];
    module: ModuleInfo;
    order: Order;
    selected: string | null;
  } = $props();

  const zone = $derived(school.timeZone);
  const period = $derived.by(() => {
    const days = groups.flatMap(({ rows }) => rows).find(({ days }) => days.length)?.days;
    const [from, to] = [days?.[0]?.day, days?.at(-1)?.day];
    return from && to ? `${dayTitle(from).split(' ')[0]}–${dayTitle(to).replace(/(\S+ \S{3})\S*/, '$1')}` : '';
  });
  const columns: readonly { readonly id: Column; readonly title: string }[] = [
    { id: 'name', title: 'Студент' },
    { id: 'where', title: 'Где сейчас' },
    { id: 'last', title: 'Последнее занятие' },
    { id: 'days', title: 'По дням' },
    { id: 'state', title: 'Состояние' },
  ];
  const sort = (by: Column) => {
    order = { by, up: order.by === by ? !order.up : firstUp[by] };
  };
  const choices = [
    { value: 'last', title: 'Давно не было занятий' },
    { value: 'state', title: 'Состояние' },
    { value: 'where', title: 'Место в программе' },
    { value: 'days', title: 'Реже занятия' },
    { value: 'name', title: 'Имя' },
  ] as const satisfies readonly { value: Column; title: string }[];

  const href = (row: Row) => hrefTo({ screen: 'student', itemId: row.id });
  /** Карточка уже открыта — меняем её: «Закрыть» и «Назад» ведут к таблице, а не к прошлой карточке. */
  const swap = (event: MouseEvent, id: string) => {
    if (!selected || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    router.to({ screen: 'student', itemId: id }, 'swap');
  };
  const last = (row: Row) => (row.studiedAt ? dayWords(row.studiedAt, school.now, zone) : '—');
  /** Свою задачу «давно без занятий» состояние уже назвало. */
  const waits = (row: Row) =>
    row.task && row.task.kind !== 'student-idle' ? `Ждёт тебя: ${taskAbout(row.task).short}` : null;
</script>

{#snippet where(row: Row)}
  {#if school.partMissing && row.record}
    <span class="missing">данные не получены</span>
  {:else if row.where && row.done !== null}
    <span class="place">{row.where}</span>
    <MiniRoad {module} done={row.done} tone={row.sign ? toneOf(row.sign) : 'here'} />
  {:else}
    <span class="text-muted">Ещё не в потоке</span>
  {/if}
{/snippet}

{#snippet state(row: Row)}
  {const waiting = $derived(waits(row))}
  {#if waiting}
    <StateSign tone="wait" text={waiting} />
  {:else if row.sign}
    <StateSign tone={toneOf(row.sign)} text={stateText(row.sign, school.now, zone)} />
  {/if}
{/snippet}

{#if desk.current}
  <table>
    <thead>
      <tr>
        {#each columns as column (column.id)}
          {const isActive = $derived(order.by === column.id)}
          <th
            scope="col"
            class="c-{column.id}"
            aria-sort={isActive ? (order.up ? 'ascending' : 'descending') : 'none'}
          >
            <button class={[{ active: isActive }]} onclick={() => sort(column.id)}>
              <span>{column.title}{#if column.id === 'days' && period}<span class="period">{period}</span>{/if}</span>
              {#if isActive}
                {#if order.up}<ArrowUp aria-hidden="true" />{:else}<ArrowDown aria-hidden="true" />{/if}
              {/if}
            </button>
          </th>
        {/each}
      </tr>
    </thead>
    {#each groups as group (group.title)}
      <tbody>
        <tr class="group"><th colspan="5" scope="rowgroup">{group.title} <span>{group.rows.length}</span></th></tr>
        {#each group.rows as row (row.id)}
          <tr class={['line', { open: selected === row.id, left: row.record?.left }]}>
            <th scope="row">
              <a
                href={href(row)}
                aria-current={selected === row.id ? 'true' : undefined}
                onclick={(event) => swap(event, row.id)}>{row.name}</a>
            </th>
            <td class="c-where">{@render where(row)}</td>
            <td>{last(row)}</td>
            <td>{#if row.record?.status === 'active'}<DayDots days={row.days} />{/if}</td>
            <td>{@render state(row)}</td>
          </tr>
        {/each}
      </tbody>
    {/each}
  </table>
{:else}
  <label class="sorting">
    <span>Сначала</span>
    <select class="b-field" value={order.by} onchange={(event) => {
      const by = choices.find(({ value }) => value === event.currentTarget.value)?.value;
      if (by) order = { by, up: true };
    }}>
      {#each choices as { value, title } (value)}<option {value}>{title}</option>{/each}
    </select>
  </label>
  {#each groups as group (group.title)}
    <h2 class="group-title">{group.title} <span>{group.rows.length}</span></h2>
    <ul>
      {#each group.rows as row (row.id)}
        <li>
          <a class="card" href={href(row)}>
            <span class="top">
              <span class="who">{row.name}</span>
              <span class="when">{row.studiedAt ? last(row) : ''}</span>
            </span>
            <span class="status">{@render state(row)}</span>
            {#if row.record}
              <span class="road">
                <span class="min-w-0 flex-1">{@render where(row)}</span>
                {#if row.record.status === 'active'}<DayDots days={row.days} />{/if}
              </span>
            {/if}
          </a>
        </li>
      {/each}
    </ul>
  {/each}
{/if}

<style>
  .place {
    display: block;
    margin-bottom: 0.1875rem;
    white-space: nowrap;
  }

  .missing {
    color: var(--stop-text);
    font-weight: 600;
  }

  /* --- Таблица --- */

  table {
    width: 100%;
    border-collapse: collapse;
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    line-height: 1.25;
  }

  thead th {
    padding: 0;
    border-bottom: 1.5px solid var(--stop-ahead);
    font-weight: 600;
    text-align: left;
    vertical-align: bottom;

    & button {
      display: flex;
      align-items: flex-end;
      gap: 0.25rem;
      width: 100%;
      min-height: 2.875rem;
      padding: 0.375rem 0.625rem 0.375rem 0;
      color: var(--muted);
      text-align: left;

      &:hover,
      &.active {
        color: var(--ink);
      }

      &.active {
        font-weight: 750;
      }

      & :global(svg) {
        width: 1rem;
        height: 1rem;
        flex: none;
      }
    }
  }

  .period {
    display: block;
    font-weight: 500;
  }

  .c-name {
    width: 6rem;
  }

  .c-where {
    width: 27%;
  }

  .c-last {
    width: 7rem;
  }

  .c-state {
    width: 27%;
  }

  .group th {
    padding: 1.125rem 0 0.25rem;
    font-size: 1.125rem;
    font-weight: 750;
    text-align: left;

    & span {
      color: var(--muted);
      font-weight: 600;
    }
  }

  .line {
    position: relative;
    border-bottom: 1px solid var(--line);

    & th,
    & td {
      height: 3.375rem;
      padding: 0.375rem 0.875rem 0.375rem 0;
      text-align: left;
      vertical-align: middle;
    }

    & th {
      font-size: 1.125rem;
      font-weight: 700;
    }

    & a::after {
      position: absolute;
      inset: 0 -0.75rem;
      content: '';
    }

    & a:focus-visible {
      outline: none;
    }

    & a:focus-visible::after {
      outline: 3px solid var(--here-text);
      outline-offset: -3px;
      border-radius: 0.375rem;
    }

    &:hover {
      background: color-mix(in oklab, var(--here) 6%, transparent);
      box-shadow:
        -0.75rem 0 0 color-mix(in oklab, var(--here) 6%, transparent),
        0.75rem 0 0 color-mix(in oklab, var(--here) 6%, transparent);
    }
  }

  .line.open {
    background: color-mix(in oklab, var(--here) 13%, var(--bg));
    box-shadow:
      -0.75rem 0 0 color-mix(in oklab, var(--here) 13%, var(--bg)),
      0.75rem 0 0 color-mix(in oklab, var(--here) 13%, var(--bg));
  }

  /* --- Список --- */

  .sorting {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-top: 0.75rem;
    font-weight: 600;

    & select {
      flex: 1;
      max-width: 20rem;
      font-weight: 500;
    }
  }

  .group-title {
    margin-top: 1.375rem;
    font-family: var(--font-sign);
    font-size: 1.1875rem;
    font-weight: 750;

    & span {
      color: var(--muted);
      font-weight: 600;
    }
  }

  .card {
    display: block;
    padding-block: 0.75rem;
    border-bottom: 1px solid var(--line);
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    line-height: 1.25;
  }

  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 1rem;
  }

  .who {
    font-size: 1.25rem;
    font-weight: 700;
  }

  .when {
    color: var(--muted);
  }

  .status {
    display: block;
    margin-top: 0.125rem;
  }

  .road {
    display: flex;
    align-items: flex-end;
    gap: 1.25rem;
    margin-top: 0.4375rem;
  }
</style>
