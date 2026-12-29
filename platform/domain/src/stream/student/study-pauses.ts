import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import type { StudyPause } from './student.state';
import type {
  EndedPause,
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

  /**
   * Истёкшая к `at`, но не закрытая пауза — последняя без `ended` при
   * `at ≥ until`: её закрывают обход и взятие новой паузы. Закрытых раньше
   * нет: новая пауза закрывает прежнюю тем же ходом.
   */
  static expiredOf(
    list: readonly StudyPause[],
    at: Timestamp,
  ): StudyPause | undefined {
    const last = list.at(-1);
    return last !== undefined && last.ended === undefined && at >= last.until
      ? last
      : undefined;
  }

  /**
   * Пауза простоя, начатого в `since`: последняя, если кончилась сроком
   * (закрыта или нет) после `since` и не позже `at` — после неё занятий не
   * было. Кончившаяся занятием в простой не входит: занятие его и начало.
   */
  static inIdleOf(
    list: readonly StudyPause[],
    since: Timestamp,
    at: Timestamp,
  ): StudyPause | undefined {
    const last = list.at(-1);
    if (last === undefined) return undefined;
    const end = StudyPauses.endOf(last);
    const byTerm = (last.ended?.by ?? 'term') === 'term';
    return byTerm && end > since && end <= at ? last : undefined;
  }

  /** Момент конца паузы: `ended.at`, иначе срок `until`. */
  static endOf(pause: StudyPause): Timestamp {
    return pause.ended?.at ?? pause.until;
  }

  /**
   * Сколько времени отрезка `[from, to]` пришлось на паузы: пауза — от
   * `resumedAt` (взята снова после занятия) или `takenAt` до `ended.at`, иначе
   * до `until`. Дней школы не нужно — так же, как `currentOf`.
   */
  static pausedMs(
    list: readonly StudyPause[],
    from: Timestamp,
    to: Timestamp,
  ): number {
    let sum = 0;
    for (const pause of list) {
      const start = Math.max(from, pause.resumedAt ?? pause.takenAt);
      const end = Math.min(to, StudyPauses.endOf(pause));
      if (end > start) sum += end - start;
    }
    return sum;
  }

  /**
   * Была ли пауза на отрезке `[from, to)`. От `takenAt` и у взятой снова: в
   * отличие от простоя (`pausedMs`), занятие посреди дня дни паузы не отменяет.
   */
  static touches(
    list: readonly StudyPause[],
    from: Timestamp,
    to: Timestamp,
  ): boolean {
    return list.some(
      (it) => Math.max(from, it.takenAt) < Math.min(to, StudyPauses.endOf(it)),
    );
  }

  /** Идущая пауза в `at` (`currentOf`). */
  current(at: Timestamp): StudyPause | undefined {
    return StudyPauses.currentOf(this.list, at);
  }

  /**
   * Пауза, которую можно продлить встык в `at` (правило 5): идущая; иначе
   * последняя, если кончилась сегодня (день школы) сроком — закрыта обходом
   * или ещё нет — или занятием. Кончившуюся уходом или итогом не продлевают.
   */
  extendable(at: Timestamp): StudyPause | undefined {
    const current = this.current(at);
    if (current !== undefined) return current;
    const last = this.list.at(-1);
    if (last === undefined) return undefined;
    const by = last.ended?.by ?? 'term';
    const today =
      this.day.dayNumber(StudyPauses.endOf(last)) === this.day.dayNumber(at);
    return today && (by === 'term' || by === 'study') ? last : undefined;
  }

  /**
   * Дней до прежнего конца, если «как было» к паузе `pause` в `at` возможно:
   * её кончило занятие, а конец по сроку впереди; иначе `undefined`.
   */
  asBeforeDays(
    pause: StudyPause | undefined,
    at: Timestamp,
  ): number | undefined {
    if (pause?.ended?.by !== 'study' || pause.until <= at) return undefined;
    return this.day.dayNumber(pause.until) - this.day.dayNumber(at);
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
    const offer = this.extendable(at) === undefined ? 'new' : 'extend';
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
              until: last.pause.until,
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
   * Конец паузы в `days` дней, взятой в `at`: продлевается идущая или
   * кончившаяся сроком сегодня — от её конца, кончившаяся занятием сегодня и
   * новая — от сегодня; начало дня школы через `days` дней.
   */
  untilFor(at: Timestamp, days: number): Timestamp {
    const target = this.extendable(at);
    const from =
      target === undefined || target.ended?.by === 'study' ? at : target.until;
    return this.day.startOfDayAfter(from, days);
  }

  /**
   * Последние дни готовых сроков в `at` (`PauseEndsVo`) тем же правилом, что
   * `untilFor`; «как было» — когда оно пройдёт (`asBeforeDays` в остатке).
   * Взять паузу нельзя (`blocked` или остатка нет) — `undefined`.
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
    const target = this.extendable(at);
    const asBefore = this.asBeforeDays(target, at);
    return {
      ...(left >= WEEK_DAYS ? { week: lastDay(WEEK_DAYS) } : {}),
      ...(left >= 2 * WEEK_DAYS ? { twoWeeks: lastDay(2 * WEEK_DAYS) } : {}),
      left: lastDay(left),
      ...(target !== undefined && asBefore !== undefined && asBefore <= left
        ? { asBefore: this.lastDay(target) }
        : {}),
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
    const end = StudyPauses.endOf(pause);
    return Math.max(
      1,
      this.day.dayNumber(end) - this.day.dayNumber(pause.takenAt),
    );
  }
}
