import { F, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import type { SchoolDay } from '../school-day';
import {
  STUDY_PAUSE_ENDINGS,
  type StudyPause,
  type StudyPauseEnding,
} from './student.state';

/**
 * Почему паузу взять нельзя — то же правило и порядок, что отказы
 * `StudentAr.takePause`: не учится, поток не начался, ждёт итога, идёт
 * занятие, паузы за поток не осталось.
 */
export const PAUSE_NONE_REASONS = [
  'not_studying',
  'not_started',
  'awaits_outcome',
  'session',
  'no_left',
] as const;
export type PauseNoneReason = (typeof PAUSE_NONE_REASONS)[number];

const lastDayField = () =>
  F.string('Последний день паузы по сроку — ГГГГ-ММ-ДД дня школы');

/**
 * Пауза записи в чтениях — одно состояние на `getStudentProgress` и
 * `getStudentIdle`: идущая и последняя кончившаяся, паузы за поток и остаток,
 * можно ли взять паузу (`offer`) и почему нельзя — тем же правилом, что
 * отказы операции. Есть при любом статусе записи.
 */
export const PauseStateVo = v.pipe(
  v.object({
    current: v.optional(
      v.pipe(
        v.object({
          lastDay: lastDayField(),
          until: F.timestamp(
            'конца паузы: начало дня школы после последнего дня',
          ),
          number: F.int('Номер паузы в потоке, с 1'),
          extensions: F.int('Сколько раз пауза продлена'),
        }),
        v.description('Идущая пауза; нет — не на паузе'),
      ),
    ),
    last: v.optional(
      v.pipe(
        v.object({
          lastDay: lastDayField(),
          endedAt: F.timestamp('конца паузы'),
          endedBy: F.picklist(
            STUDY_PAUSE_ENDINGS,
            'Чем кончилась пауза: сроком, занятием, уходом или итогом модуля',
          ),
        }),
        v.description('Последняя кончившаяся пауза; нет — пауз не кончалось'),
      ),
    ),
    count: F.int('Пауз в потоке'),
    days: F.int('Дней пауз в потоке; идущая — целиком'),
    termDays: F.int(
      'Сколько дней пауз можно за поток — срок без занятий потока',
    ),
    leftDays: F.int('Сколько дней пауз осталось в потоке'),
    offer: F.picklist(
      ['new', 'extend', 'none'],
      'Что можно сейчас: взять новую паузу, продлить идущую или ничего',
    ),
    noneReason: v.optional(
      F.picklist(
        PAUSE_NONE_REASONS,
        'Почему паузу взять нельзя: не учится, поток не начался, ждёт итога, идёт занятие, паузы не осталось',
      ),
    ),
  }),
  v.description('Пауза в учёбе: идущая, последняя, счёт и остаток за поток'),
);
export type PauseState = v.InferOutput<typeof PauseStateVo>;

/** Неделя и две недели паузы, дней. */
const WEEK_DAYS = 7;

/**
 * Последние дни готовых сроков паузы — тем же правилом, что «Взять паузу»:
 * от сегодня или от конца идущей. Остаток есть всегда, неделя и две недели —
 * если помещаются в остаток.
 */
export const PauseEndsVo = v.pipe(
  v.object({
    week: v.optional(
      F.string('Последний день, если взять неделю — ГГГГ-ММ-ДД дня школы'),
    ),
    twoWeeks: v.optional(
      F.string('Последний день, если взять две недели — ГГГГ-ММ-ДД'),
    ),
    left: F.string('Последний день, если взять весь остаток — ГГГГ-ММ-ДД'),
  }),
  v.description(
    'Последние дни готовых сроков паузы; неделя и две — если помещаются в остаток',
  ),
);
export type PauseEnds = v.InferOutput<typeof PauseEndsVo>;

/** Кончившаяся пауза: сама пауза, момент и причина конца. */
export type EndedPause = {
  readonly pause: StudyPause;
  readonly endedAt: Timestamp;
  readonly endedBy: StudyPauseEnding;
};

/**
 * Паузы записи — одно правило для операции «Взять паузу» и чтений: идущая,
 * последняя кончившаяся, число, дни и остаток за поток. Пауза без `ended`
 * при `at ≥ until` кончилась сроком в `until` — так у каждой паузы списка,
 * даже если обход её ещё не закрыл. Дни — дни школы: от дня взятия до дня
 * конца (`until` или `ended.at`; день возвращения — день учёбы), не меньше
 * одного. Неизменяем; меняет список `StudentAr`.
 */
export class StudyPauses {
  constructor(
    private readonly list: readonly StudyPause[],
    private readonly day: SchoolDay,
  ) {}

  /**
   * Идущая пауза в `at`: последняя, без `ended` и до `until`. Дней школы не
   * нужно — вопрос «на паузе ли» задают и правила простоя без зоны.
   */
  static currentOf(
    list: readonly StudyPause[],
    at: Timestamp,
  ): StudyPause | undefined {
    const last = list.at(-1);
    return last !== undefined && last.ended === undefined && at < last.until
      ? last
      : undefined;
  }

  /** Идущая пауза в `at` (`currentOf`). */
  current(at: Timestamp): StudyPause | undefined {
    return StudyPauses.currentOf(this.list, at);
  }

  /** Последняя кончившаяся к `at` пауза с моментом и причиной конца. */
  lastEnded(at: Timestamp): EndedPause | undefined {
    for (const pause of [...this.list].reverse()) {
      const ending = this.ending(pause, at);
      if (ending !== undefined) return { pause, ...ending };
    }
    return undefined;
  }

  /** Число пауз в потоке. */
  count(): number {
    return this.list.length;
  }

  /** Номер паузы в потоке, с 1; не из списка — 0. */
  numberOf(pause: StudyPause): number {
    return this.list.indexOf(pause) + 1;
  }

  /** Дней пауз за поток; идущая — целиком, до `until`. */
  days(): number {
    let sum = 0;
    for (const pause of this.list) sum += this.daysOf(pause);
    return sum;
  }

  /** Остаток дней пауз при сроке потока `termDays`, не меньше 0. */
  leftDays(termDays: number): number {
    return Math.max(0, termDays - this.days());
  }

  /**
   * Состояние пауз в `at` при сроке потока `termDays`; `blocked` — почему
   * паузу взять нельзя по записи (без остатка: его правило здесь).
   */
  stateAt(
    at: Timestamp,
    termDays: number,
    blocked: PauseNoneReason | undefined,
  ): PauseState {
    const current = this.current(at);
    const last = this.lastEnded(at);
    const leftDays = this.leftDays(termDays);
    const noneReason = blocked ?? (leftDays === 0 ? 'no_left' : undefined);
    const offer = current === undefined ? 'new' : 'extend';
    return {
      ...(current === undefined
        ? {}
        : {
            current: {
              lastDay: this.lastDay(current),
              until: current.until,
              number: this.numberOf(current),
              extensions: current.extensions,
            },
          }),
      ...(last === undefined
        ? {}
        : {
            last: {
              lastDay: this.lastDay(last.pause),
              endedAt: last.endedAt,
              endedBy: last.endedBy,
            },
          }),
      count: this.count(),
      days: this.days(),
      termDays,
      leftDays,
      ...(noneReason === undefined
        ? { offer }
        : { offer: 'none' as const, noneReason }),
    };
  }

  /**
   * Конец паузы в `days` дней, взятой в `at`: идёт пауза — от её конца
   * (продление), иначе от сегодня; начало дня школы через `days` дней.
   */
  untilFor(at: Timestamp, days: number): Timestamp {
    return this.day.startOfDayAfter(this.current(at)?.until ?? at, days);
  }

  /**
   * Последние дни готовых сроков в `at` (`PauseEndsVo`); взять паузу нельзя
   * (`blocked` или остатка нет) — `undefined`.
   */
  endsAt(
    at: Timestamp,
    termDays: number,
    blocked: PauseNoneReason | undefined,
  ): PauseEnds | undefined {
    const left = this.leftDays(termDays);
    if (blocked !== undefined || left === 0) return undefined;
    const lastDay = (days: number) =>
      this.day.lastDayBefore(this.untilFor(at, days));
    return {
      ...(left >= WEEK_DAYS ? { week: lastDay(WEEK_DAYS) } : {}),
      ...(left >= 2 * WEEK_DAYS ? { twoWeeks: lastDay(2 * WEEK_DAYS) } : {}),
      left: lastDay(left),
    };
  }

  /** Последний день паузы по сроку — `ГГГГ-ММ-ДД` дня школы. */
  lastDay(pause: StudyPause): string {
    return this.day.lastDayBefore(pause.until);
  }

  /** Конец паузы к `at`: из `ended` или сроком в `until`; идёт — `undefined`. */
  private ending(
    pause: StudyPause,
    at: Timestamp,
  ): Omit<EndedPause, 'pause'> | undefined {
    if (pause.ended !== undefined) {
      return { endedAt: pause.ended.at, endedBy: pause.ended.by };
    }
    return at >= pause.until
      ? { endedAt: pause.until, endedBy: 'term' }
      : undefined;
  }

  private daysOf(pause: StudyPause): number {
    const end = pause.ended?.at ?? pause.until;
    return Math.max(
      1,
      this.day.dayNumber(end) - this.day.dayNumber(pause.takenAt),
    );
  }
}
