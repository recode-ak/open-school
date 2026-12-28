<script lang="ts" module>
  /** Человек на дороге: стоит у своего урока. */
  export type Pin = {
    readonly id: string;
    readonly name: string;
    /** Место урока в модуле, с нуля. */
    readonly at: number;
    readonly tone: 'done' | 'rest' | 'wait' | 'stop' | 'plain';
    readonly href: string;
    readonly note: string;
  };
  export type Finisher = Omit<Pin, 'at'>;
</script>

<script lang="ts">
  import Flag from '@lucide/svelte/icons/flag';
  import Pause from '@lucide/svelte/icons/pause';
  import type { Snippet } from 'svelte';
  import type { Lesson, ModuleInfo } from '../../data/mock.types.ts';
  import { dayTitle } from '../shared/time.ts';
  import { lessons as lessonsWord } from '../shared/words.ts';
  import { type DayAtStop, roadOf, type Stretch } from './road.ts';

  const {
    module,
    painted = 0,
    here = null,
    tone = 'here',
    marks = new Map(),
    pins = [],
    finishers = [],
    selected = null,
    inline = false,
    ghost = false,
    projectHref,
    lessonHref,
    sign,
    details,
  }: {
    module: ModuleInfo;
    /** Сколько дороги закрашено, в уроках; дробное — во время движения. */
    painted?: number;
    /** Урок, где стоит человек; `null` — отметки «ты здесь» нет. */
    here?: number | null;
    tone?: 'here' | 'rest' | 'wait' | 'away';
    marks?: ReadonlyMap<number, DayAtStop>;
    pins?: readonly Pin[];
    /** Прошли программу и стоят у флага. */
    finishers?: readonly Finisher[];
    selected?: string | null;
    /** Подробное раскрывается на самой дороге: рядом для него нет места. */
    inline?: boolean;
    /** Очертания, пока школа отвечает. */
    ghost?: boolean;
    projectHref?: (id: string) => string;
    lessonHref?: (lesson: Lesson) => string;
    /** Знак под отметкой «ты здесь». */
    sign?: Snippet;
    details?: Snippet<[Stretch]>;
  } = $props();

  const plan = $derived(roadOf(module.projects));

  /** Сколько строк займёт название на телефоне 360: высота ряда нужна повороту. */
  const linesOf = (stretch: Stretch | undefined): number => {
    if (!stretch) return 1;
    const room = (stretch.dir === 1 ? plan.slots - stretch.from : stretch.from) * (290 / plan.slots) - 10;
    return Math.min(2, Math.ceil((stretch.project.title.length * 7.3) / room));
  };

  /** Отметка, человек или флаг стоят под самым названием: ему нужен просвет. */
  const needsLift = (stretch: Stretch | undefined, order: number): boolean =>
    stretch !== undefined &&
    (order === plan.stretches.length - 1 ||
      stretch.stops.some(({ index }) => index === here || pins.some(({ at }) => at === index)));

  const rows = $derived(
    plan.stretches.map((stretch, order) => {
      const first = stretch.stops[0]?.index ?? 0;
      const size = stretch.stops.length;
      const passed = Math.min(size, Math.max(0, painted - first));
      const hereStop = stretch.stops.find(({ index }) => index === here) ?? null;
      const ownMarks = stretch.stops.flatMap((stop, at) => {
        const mark = marks.get(stop.index);
        if (!mark || stop.index === here || stop.index >= painted) return [];
        // Месяц пишем там, где он сменился и для него есть место.
        const near = marks.has(stop.index + 1) || marks.has(stop.index - 1);
        return [{ ...mark, x: stop.x, near, at }];
      });
      return {
        ...stretch,
        order,
        size,
        first,
        passed,
        hereStop,
        ownMarks,
        ownPins: pins.flatMap((pin) => {
          const stop = stretch.stops.find(({ index }) => index === pin.at);
          return stop ? [{ ...pin, x: stop.x }] : [];
        }),
        state: hereStop ? 'here' : passed >= size && size > 0 && painted > 0 ? 'done' : 'ahead',
        lines: linesOf(stretch),
        nextLines: linesOf(plan.stretches[order + 1]),
        lift: needsLift(stretch, order),
        nextLift: needsLift(plan.stretches[order + 1], order + 1),
        last: order === plan.stretches.length - 1,
        /** Поворот стоит у самого края — знак его не закроет. */
        edge: stretch.dir === 1 ? plan.slots - stretch.to < 0.5 : stretch.to < 0.5,
      } as const;
    }),
  );

  const stateWords = { done: 'пройден', here: 'ты здесь', ahead: 'впереди' } as const;
  const showState = $derived(painted > 0 || here !== null);

  const monthSeen = (order: number, at: number): boolean => {
    const own = rows[order]?.ownMarks;
    const mark = own?.[at];
    const before = at > 0 ? own?.[at - 1] : rows.slice(0, order).findLast((row) => row.ownMarks.length)?.ownMarks.at(-1);
    return mark?.day.slice(0, 7) === before?.day.slice(0, 7);
  };
  const shortDay = (day: string, withMonth: boolean): string => {
    const [number, month] = dayTitle(day).split(' ');
    return withMonth ? `${number}\u00a0${month?.slice(0, 3)}` : (number ?? '');
  };
</script>

{#snippet face(pin: Finisher)}
  <a class="pin {pin.tone}" href={pin.href}>
    <span class="face" aria-hidden="true">{pin.name.slice(0, 1)}</span>
    <span class="who">{pin.name}<span class="sr-only">: {pin.note}</span></span>
  </a>
{/snippet}

<div class={['road', { ghost }]} style:--slots={plan.slots} aria-hidden={ghost ? 'true' : undefined}>
  <ol aria-label="Программа модуля «{module.title}»">
    {#each rows as row (row.project.id)}
      {const isOpen = $derived(inline && selected === row.project.id)}
      <li
        class={['row', row.state, { back: row.dir === -1, selected: selected === row.project.id, away: row.hereStop && tone === 'away' }]}
        data-project={row.project.id}
        style:--from={row.from}
        style:--to={row.to}
        style:--size={row.size}
        style:--passed={row.passed}
        style:--n={row.lines}
        style:--n-next={row.nextLines}
        style:--lift={row.lift ? 1 : 0}
        style:--lift-next={row.nextLift ? 1 : 0}
      >
        <svelte:element
          this={projectHref ? 'a' : 'div'}
          class="name"
          href={projectHref?.(row.project.id)}
          aria-expanded={projectHref && inline ? isOpen : undefined}
          aria-current={projectHref && !inline && selected === row.project.id ? 'true' : undefined}
        >
          <span class="post">{row.number}</span>
          <span class="title">
            {ghost ? '' : row.project.title}
            <span class="sr-only">
              — проект {row.number}, {lessonsWord(row.size)}{showState ? `, ${stateWords[row.state]}` : ''}
            </span>
          </span>
        </svelte:element>

        <div class="band" aria-hidden="true">
          <span class="way"></span>
          <span class="way passed"></span>
          {#each row.stops as stop (stop.index)}
            <span class={['point', { on: stop.index < painted }]} style:--x={stop.x}></span>
          {/each}
          {#if lessonHref && !ghost}
            {#each row.stops as stop (stop.index)}
              <a
                class={['hit', { left: stop.x > plan.slots / 2 }]}
                href={lessonHref(stop.lesson)}
                tabindex="-1"
                style:--x={stop.x}
              >
                <span class="tip">{stop.number}. {stop.lesson.title}</span>
              </a>
            {/each}
          {/if}
          {#if row.hereStop}
            <span class="here-dot {tone}" style:--x={row.hereStop.x}>
              {#if tone === 'rest'}<Pause />{/if}
            </span>
          {/if}
        </div>

        {#if row.last}
          <span class={['finish', { on: painted >= row.first + row.size }]} aria-hidden="true"><Flag /></span>
          {#if finishers.length > 0}
            <ul class="finishers">
              {#each finishers as pin (pin.id)}
                <li>{@render face(pin)}</li>
              {/each}
            </ul>
          {/if}
        {:else}
          <span class={['turn', { on: painted > 0 && painted >= row.first + row.size }]} aria-hidden="true"></span>
        {/if}

        {#if row.ownMarks.length > 0}
          <p class="days">
            <span class="sr-only">Занятия кончались здесь:</span>
            {#each row.ownMarks as mark, at (mark.day)}
              <span class="day" style:--x={mark.x}>
                {shortDay(mark.day, !mark.near && !monthSeen(row.order, at))}<span class="sr-only">, </span>
              </span>
            {/each}
          </p>
        {/if}

        {#if row.ownPins.length > 0}
          <ul class="pins">
            {#each row.ownPins as pin (pin.id)}
              <li style:--x={pin.x}>
                {@render face(pin)}
              </li>
            {/each}
          </ul>
        {/if}

        {#if row.hereStop && sign}
          <div class={['gap sign-gap', { edge: row.edge }]} style:--x={row.hereStop.x}>
            <span class="stem {tone}" aria-hidden="true"></span>
            <div class="sign">{@render sign()}</div>
          </div>
        {/if}
        {#if isOpen && details}
          <div class={['gap', { edge: row.edge }]}>{@render details(row)}</div>
        {/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  .road {
    container-type: inline-size;
    --r: 1rem;
    --w: 0.75rem;
    --side: 1.125rem;
  }

  .row {
    --u: calc((100cqw - 2 * var(--side)) / var(--slots));
    /* Над отметкой просвет больше: она не должна лечь на название. */
    --label: calc(var(--n) * 1.1875rem + 0.5rem + var(--lift) * 0.4375rem);
    --label-next: calc(var(--n-next) * 1.1875rem + 0.5rem + var(--lift-next) * 0.4375rem);
    --left: calc(var(--side) + var(--from) * var(--u));
    position: relative;
    padding-bottom: 0.875rem;
    scroll-margin-block: 5rem;
  }

  /* --- Название участка: столб с номером стоит у поворота --- */

  .name {
    display: flex;
    align-items: flex-end;
    gap: 0.5rem;
    height: var(--label);
    padding-bottom: calc(0.375rem + var(--lift) * 0.4375rem);
    padding-left: calc(var(--left) - var(--side) + 0.25rem);
    font-family: var(--font-sign);
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.1875rem;
  }

  .back .name {
    flex-direction: row-reverse;
    padding-right: calc(100cqw - var(--left) - var(--side) + 0.25rem);
    padding-left: 0;
    text-align: right;
  }

  /* Нажимается весь ряд, а не только название. */
  a.name::after {
    position: absolute;
    inset: 0 0 auto;
    height: max(2.875rem, calc(var(--label) + var(--w) + 0.75rem));
    content: '';
  }

  .title {
    text-wrap: balance;
  }

  a.name:hover .title,
  .selected a.name .title {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.2em;
  }

  .post {
    display: grid;
    flex: none;
    place-items: center;
    min-width: 1.4375rem;
    height: 1.25rem;
    padding-inline: 0.25rem;
    border-radius: 0.3125rem;
    background: var(--road);
    font-size: 0.9375rem;
    font-variant-numeric: tabular-nums;
    font-weight: 750;
    line-height: 1;
  }

  .done .post {
    background: var(--done);
    color: var(--sheet);
  }

  .here .post {
    background: var(--here);
    color: var(--here-ink);
  }

  .here.away .post {
    background: var(--away);
  }

  .here .title {
    font-weight: 750;
  }

  /* --- Полотно --- */

  .band {
    position: relative;
    height: var(--w);
  }

  .way {
    position: absolute;
    top: 0;
    left: var(--left);
    width: calc(var(--size) * var(--u));
    height: 100%;
    background: var(--road);
  }

  .back .way {
    left: calc(var(--left) - var(--size) * var(--u));
  }

  .way.passed {
    width: calc(var(--passed) * var(--u));
    background: var(--done);
  }

  .back .way.passed {
    left: calc(var(--left) - var(--passed) * var(--u));
  }

  li:first-child .way {
    border-start-start-radius: var(--w);
    border-end-start-radius: var(--w);
  }

  .turn {
    position: absolute;
    top: var(--label);
    bottom: calc(-1 * (var(--label-next) + var(--w)));
    left: calc(var(--side) + var(--to) * var(--u) - 0.5px);
    width: calc(var(--r) + 0.5px);
    border: var(--w) solid var(--road);
    border-left: 0;
    border-radius: 0 var(--r) var(--r) 0;
  }

  .back .turn {
    left: calc(var(--side) + var(--to) * var(--u) - var(--r));
    border-right: 0;
    border-left: var(--w) solid var(--road);
    border-radius: var(--r) 0 0 var(--r);
  }

  .turn.on {
    border-color: var(--done);
  }

  .point,
  .here-dot,
  .hit,
  .day,
  .pins li {
    position: absolute;
    left: calc(var(--side) + var(--x) * var(--u));
  }

  .point {
    top: 50%;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--stop-ahead);
    transform: translate(-50%, -50%);
  }

  .point.on {
    background: var(--sheet);
  }

  .here-dot {
    display: grid;
    z-index: 2;
    place-items: center;
    top: 50%;
    width: 1.75rem;
    height: 1.75rem;
    border: 0.25rem solid var(--sheet);
    border-radius: 50%;
    background: var(--here);
    box-shadow: 0 0 0 0.1875rem var(--here);
    color: var(--here-ink);
    transform: translate(-50%, -50%);
  }

  .here-dot::before {
    position: absolute;
    z-index: -1;
    inset: -0.4375rem;
    border-radius: 50%;
    background: var(--here);
    opacity: 0.35;
    content: '';
    animation: halo 2.6s ease-out infinite;
  }

  .here-dot.rest {
    background: var(--rest);
    box-shadow: 0 0 0 0.1875rem var(--rest);

    & :global(svg) {
      width: 0.8125rem;
      height: 0.8125rem;
      fill: currentColor;
    }
  }

  .here-dot.wait {
    background: var(--wait);
    box-shadow: 0 0 0 0.1875rem var(--wait);
  }

  .here-dot.away {
    background: var(--away);
    box-shadow: 0 0 0 0.1875rem var(--away);
  }

  .here-dot.rest::before,
  .here-dot.wait::before,
  .here-dot.away::before {
    content: none;
  }

  @keyframes halo {
    from {
      opacity: 0.45;
      transform: scale(0.7);
    }

    70%,
    to {
      opacity: 0;
      transform: scale(1.7);
    }
  }

  .finish {
    display: grid;
    position: absolute;
    top: calc(var(--label) + var(--w) / 2);
    left: calc(var(--side) + var(--to) * var(--u));
    place-items: center;
    width: 2rem;
    height: 2rem;
    border: 0.1875rem solid var(--road);
    border-radius: 50%;
    background: var(--sheet);
    transform: translate(-50%, -50%);

    & :global(svg) {
      width: 1rem;
      height: 1rem;
    }
  }

  .finish.on {
    border-color: var(--done);
    color: var(--done-ink);
  }

  /* --- Дни занятий --- */

  .days {
    position: relative;
    height: 1.125rem;
    margin-bottom: -0.25rem;
  }

  .row.here .days {
    height: 1.375rem;

    & .day {
      top: 0.4375rem;
    }
  }

  .day {
    top: 0.125rem;
    color: var(--done-ink);
    font-family: var(--font-sign);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    line-height: 1.125rem;
    white-space: nowrap;
    transform: translateX(-50%);
  }

  /* --- Люди на дороге --- */

  .pins {
    position: relative;
    height: 1.625rem;
  }

  .pins li {
    top: calc(-0.5 * var(--w) - 0.875rem);
    transform: translateX(-50%);
  }

  .finishers {
    display: flex;
    position: absolute;
    top: calc(var(--label) - 0.5rem);
    left: calc(var(--side) + var(--to) * var(--u) + 1.5rem);
    gap: 0.5rem;
  }

  .back .finishers {
    right: calc(100cqw - var(--side) - var(--to) * var(--u) + 1.5rem);
    left: auto;
  }

  .pin {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 2.875rem;
    min-height: 2.875rem;
    font-family: var(--font-sign);
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.0625rem;

    &:hover .who {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }

  .face {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border: 0.125rem solid var(--sheet);
    border-radius: 50%;
    background: var(--ink);
    color: var(--sheet);
    font-size: 0.9375rem;
    font-weight: 700;
  }

  .pin.done .face {
    background: var(--done);
  }

  .pin.rest .face {
    background: var(--rest);
    color: var(--here-ink);
  }

  .pin.wait .face {
    background: var(--wait);
    color: var(--here-ink);
  }

  .pin.stop .face {
    background: var(--stop);
    color: var(--here-ink);
  }

  /* --- Дорога раздвигается: знак и подробное --- */

  .gap {
    position: relative;
    z-index: 1;
    margin-top: 0.875rem;
  }

  .edge {
    padding-right: calc(var(--side) + 0.375rem);
  }

  .back .edge {
    padding-right: 0;
    padding-left: calc(var(--side) + 0.375rem);
  }

  .stem {
    position: absolute;
    bottom: 100%;
    left: calc(var(--side) + var(--x) * var(--u) - 0.125rem);
    width: 0.25rem;
    height: 1rem;
    background: var(--here);
  }

  .days + .sign-gap .stem {
    height: 1.875rem;
  }

  .stem.rest {
    background: var(--rest);
  }

  .stem.wait {
    background: var(--wait);
  }

  .stem.away {
    background: var(--away);
  }

  .hit {
    display: none;
  }

  /* На 360 длинное слово не влезает рядом со столбом. */
  @container (width < 21rem) {
    .name {
      font-size: 1rem;
    }
  }

  /* --- Места хватает: одна строка на название, уроки нажимаются сами --- */

  @container (width >= 35rem) {
    .row {
      --r: 1.25rem;
      --w: 1rem;
      --side: 1.375rem;
      --label: calc(1.625rem + var(--lift) * 0.4375rem);
      --label-next: calc(1.625rem + var(--lift-next) * 0.4375rem);
      padding-bottom: 0.875rem;
    }

    .name {
      font-size: 1.125rem;
    }

    .point {
      width: 8px;
      height: 8px;
    }

    .hit {
      display: block;
      z-index: 1;
      top: -0.25rem;
      width: var(--u);
      height: 2.75rem;
      transform: translateX(-50%);
    }

    .hit:hover::before {
      position: absolute;
      top: 0.25rem;
      left: 50%;
      width: var(--w);
      height: var(--w);
      border-radius: 50%;
      background: var(--ink);
      transform: translateX(-50%);
      content: '';

      @media (hover: none) {
        display: none;
      }
    }

    .tip {
      display: none;
      position: absolute;
      z-index: 5;
      top: 1.625rem;
      left: 50%;
      width: max-content;
      max-width: 22rem;
      padding: 0.375rem 0.625rem;
      border-radius: 0.375rem;
      background: var(--ink);
      color: var(--bg);
      font-family: var(--font-sign);
      font-size: 1rem;
      font-weight: 600;
      line-height: 1.2;
      transform: translateX(-1.5rem);
    }

    .left .tip {
      right: 50%;
      left: auto;
      transform: translateX(1.5rem);
    }

    /* Пальцем названия уроков не подсмотреть: они — в раскрытом проекте. */
    @media (hover: hover) {
      .hit:hover {
        z-index: 6;

        & .tip {
          display: block;
        }
      }
    }

    .sign {
      width: min(29rem, 100%);
      margin-left: clamp(
        0px,
        calc(var(--side) + var(--x) * var(--u) - 5rem),
        calc(100cqw - 29rem - 2 * var(--side))
      );
    }

    .sign-gap.edge,
    .back .sign-gap.edge {
      padding-inline: 0;
    }
  }

  /* --- Очертания --- */

  .ghost {
    & .title {
      width: 9rem;
      height: 0.875rem;
      border-radius: 0.25rem;
      background: var(--road);
    }

    & .post {
      color: transparent;
    }

    & .point {
      opacity: 0;
    }

    & .finish :global(svg) {
      opacity: 0;
    }
  }
</style>
