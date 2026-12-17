import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import type { StudyPause } from './student.state';
import type {
  EndedPause,
  PauseEnded,
  PauseEnds,
  PauseNoneReason,
  PauseState,
} from './study-pauses.types';

/** Неделя паузы, дней; две недели — вдвое. */
const WEEK_DAYS = 7;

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

/**
 * Ответ действия студента, кончившего паузу (начало и возврат занятия), —
 * для операции: конец паузы по сроку → её последний день школы. Зону знает
 * только UC, поэтому перевод — у него, одним правилом на оба действия.
 */
export class PauseEndedAnswer {
  constructor(private readonly day: SchoolDay) {}

  /** Ответ с последним днём кончившейся паузы; паузы не было — без `pauseEnded`. */
  of<T extends object>(
    answer: T & { readonly pauseEnded?: PauseEnded },
  ): Omit<T, 'pauseEnded'> & { readonly pauseEnded?: { lastDay: string } } {
    const { pauseEnded, ...rest } = answer;
    if (pauseEnded === undefined) return rest;
    return {
      ...rest,
      pauseEnded: { lastDay: this.day.lastDayBefore(pauseEnded.until) },
    };
  }
}
