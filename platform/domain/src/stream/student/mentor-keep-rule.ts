import type { Result, Timestamp } from 'dmg-core';
import type { SchoolDay } from '../school-day';
import { KEEP_PRESET_DAYS } from '../study-term';
import type { KeepError } from './mentor-keep-rule.types';
import { StudentErrors } from './student.errors';
import type { StudentState } from './student.state';
import type { InactivityFacts, KeepEnds } from './student.types';
import type { StudentIdleChain } from './student-idle-chain';
import { StudyPauses } from './study-pauses';

const { ALREADY_KEPT, AWAITS_OUTCOME, IDLE_RESUMED, NOT_STUDYING, ON_PAUSE } =
  StudentErrors;

/**
 * «Напомнить позже» ментора — одно правило для команды (`StudentAr.keep`) и
 * чтения (`keepEnds`): срок решения и отказы по порядку. Строится из записи и
 * простоя (`StudentIdleChain`). Только читает; решение пишет `StudentAr`.
 */
export class MentorKeepRule {
  constructor(
    private readonly state: Pick<StudentState, 'status' | 'pauses'>,
    private readonly idle: StudentIdleChain,
  ) {}

  /**
   * Сроки готовых кнопок «Напомнить позже» на `at` — тем же правилом, что
   * `keep` (`keepUntil`, `KEEP_PRESET_DAYS`); «Напомнить позже» невозможно
   * (`keepRefusal`) — `undefined` (К3).
   */
  keepEnds(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): KeepEnds | undefined {
    if (this.keepRefusal(at, facts, day) !== undefined) return undefined;
    return {
      week: this.keepUntil(at, KEEP_PRESET_DAYS.week, day),
      twoWeeks: this.keepUntil(at, KEEP_PRESET_DAYS.twoWeeks, day),
    };
  }

  /**
   * Срок «Напомнить позже» в `days` дней от `at`: начало дня школы — обход в
   * 19:00 UTC — полночь школы, дело откроется в начале названного дня. Одно
   * место правила для команды (`keep`) и чтения (`keepEnds`).
   */
  keepUntil(at: Timestamp, days: number, day: SchoolDay): Timestamp {
    return day.startOfDayAfter(at, days);
  }

  /**
   * Почему «Напомнить позже» нельзя в `at`, по порядку: не учится или поток
   * не идёт — `NOT_STUDYING`; ждёт итога — `AWAITS_OUTCOME`; пауза идёт —
   * `ON_PAUSE` с её последним днём школы; ментору не сообщено —
   * `IDLE_RESUMED`; дело не ждёт, решение действует — `ALREADY_KEPT`. Можно
   * — `undefined`.
   */
  keepRefusal(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): Result<never, KeepError> | undefined {
    if (this.state.status !== 'active' || !facts.streamRunning) {
      return NOT_STUDYING.err();
    }
    if (facts.awaitsOutcome) return AWAITS_OUTCOME.err();
    const pause = StudyPauses.currentOf(this.state.pauses ?? [], at);
    if (pause !== undefined) {
      return ON_PAUSE.err({ lastDay: day.lastDayBefore(pause.until) });
    }
    if (this.idle.noticedAt('inactivity_warn_mentor') === undefined) {
      return IDLE_RESUMED.err();
    }
    if (!this.idle.idleCase(facts)) return ALREADY_KEPT.err();
    return undefined;
  }
}
