import type { Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import type { StudyPause } from './student.state';
import type { InactivityFacts } from './student.types';
import type { StudentIdleChain } from './student-idle-chain';
import type { PauseRecord } from './study-pause-rule.types';
import { StudyPauses } from './study-pauses';
import type {
  PauseEnded,
  PauseEnds,
  PauseMentorDays,
  PauseNoneReason,
  PauseState,
} from './study-pauses.types';
import type { StudySessionLog } from './study-session-log';

/**
 * Пауза записи глазами операций — одно правило для «Взять паузу»
 * (`StudentAr.takePause`) и чтений: можно ли взять паузу и почему нет,
 * состояние и сроки паузы, что увидит ментор, конец паузы в ответе действия.
 * Строится из списка пауз, того, что агрегат знает о записи, журнала занятий
 * и простоя (`StudentIdleChain`). Только читает; паузы пишет `StudentAr`.
 * Дни школы и остаток — `StudyPauses`.
 */
export class StudyPauseRule {
  constructor(
    private readonly list: readonly StudyPause[],
    private readonly record: PauseRecord,
    private readonly sessions: StudySessionLog,
    private readonly idle: StudentIdleChain,
  ) {}

  /**
   * Пауза записи на момент `at` при любом статусе: идущая, последняя, счёт
   * и остаток за поток (срок — `facts.idleTermDays`), можно ли взять паузу —
   * тем же правилом и порядком, что отказы `takePause`.
   */
  pauseState(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseState {
    return this.pauses(day).stateAt(
      at,
      facts.idleTermDays,
      this.pauseBlock(at, facts),
    );
  }

  /**
   * Последние дни готовых сроков паузы на `at` (неделя, две недели, остаток)
   * — тем же правилом, что `takePause`; взять паузу нельзя — `undefined`.
   */
  pauseEnds(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseEnds | undefined {
    return this.pauses(day).endsAt(
      at,
      facts.idleTermDays,
      this.pauseBlock(at, facts),
    );
  }

  /**
   * Пауза глазами ментора на `at` для экрана срока — тем же правилом, что
   * `takePause` (`mentorDueAt` без продлеваемой паузы): с какого последнего
   * дня паузы ментору придёт сообщение (не раньше сегодня — задача уже была) и
   * какой день продлеваемой паузы ему сообщён. Паузу взять нельзя —
   * `undefined`.
   */
  pauseMentor(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseMentorDays | undefined {
    if (this.pauseEnds(at, facts, day) === undefined) return undefined;
    const target = this.pauses(day).extendable(at);
    const told = target?.mentorToldUntil;
    return {
      mentorFromLastDay: day.dayOf(
        Math.max(this.idle.mentorDueAt(at, target), at),
      ),
      ...(told === undefined
        ? {}
        : { mentorToldLastDay: day.lastDayBefore(told) }),
    };
  }

  /**
   * Почему паузу взять нельзя в `at` — без остатка (его считает вызывающий по
   * сроку потока); можно — `undefined`. Учащийся в неидущем потоке — как
   * «не учится», как у `keep`.
   */
  pauseBlock(
    at: Timestamp,
    facts: InactivityFacts,
  ): Exclude<PauseNoneReason, 'no_left'> | undefined {
    if (!this.record.inProgress) return 'not_studying';
    if (this.record.enrolled) return 'not_started';
    if (!facts.streamRunning) return 'not_studying';
    if (facts.awaitsOutcome) return 'awaits_outcome';
    if (this.sessions.live(at) !== undefined) return 'session';
    return undefined;
  }

  /** Часть ответа действия, которое кончит идущую паузу: её конец по сроку. */
  pauseEndedBy(at: Timestamp): { pauseEnded?: PauseEnded } {
    const current = StudyPauses.currentOf(this.list, at);
    return current === undefined
      ? {}
      : { pauseEnded: { until: current.until } };
  }

  /** Паузы записи в днях школы. */
  private pauses(day: SchoolDay): StudyPauses {
    return new StudyPauses(this.list, day);
  }
}
