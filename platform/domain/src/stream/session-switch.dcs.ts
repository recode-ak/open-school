import { ok, type Result, type Timestamp } from 'dmg-core';
import type {
  SessionSwitchResult,
  SessionSwitchReturnError,
  SessionSwitchStartError,
} from './session-switch.types';
import type { StudentAr } from './student/student.ar';
import type { ClosedElsewhere } from './student/student.types';
import type {
  SessionReturned,
  SessionStarted,
} from './student/study-pauses.types';

/**
 * Автосмена занятия (D-OS-15): у человека открыто не больше одного занятия.
 * Мутация нескольких агрегатов одного модуля — DCS (DOM-06), не реакция на
 * событие (D-41 здесь не применяется: эффект внутримодульный). Сначала
 * операция над целевой записью; отказ — остальные не тронуты. Затем открытые
 * занятия остальных записей закрываются в тот же момент `at`. Изменённых
 * регистрирует вызывающий — сначала их, потом целевую. Открытых занятий в
 * других записях может быть несколько (гонка): закрываются все,
 * `closedElsewhere` называет последнее.
 *
 * @see session-switch.dcs.test.ts
 */
export class SessionSwitchDcs {
  constructor(
    private readonly target: StudentAr,
    private readonly others: readonly StudentAr[],
  ) {}

  /** «Начать занятие» в целевой записи. */
  startSession(
    at: Timestamp,
  ): Result<SessionSwitchResult<SessionStarted>, SessionSwitchStartError> {
    const started = this.target.startSession(at);
    if (!started.ok) return started;
    return ok(this.closeOthers(started.value, at));
  }

  /** «Вернуть занятие» в целевой записи. */
  returnSession(
    at: Timestamp,
  ): Result<SessionSwitchResult<SessionReturned>, SessionSwitchReturnError> {
    const returned = this.target.returnSession(at);
    if (!returned.ok) return returned;
    return ok(this.closeOthers(returned.value, at));
  }

  private closeOthers<A extends object>(
    answer: A,
    at: Timestamp,
  ): SessionSwitchResult<A> {
    const changed: StudentAr[] = [];
    let closedElsewhere: ClosedElsewhere | undefined;
    for (const other of this.others) {
      if (!other.hasOpenSession()) continue;
      const res = other.endSessionOnSwitch(at);
      if (!res.ok) continue;
      changed.push(other);
      if (res.value !== undefined) {
        closedElsewhere = { streamId: other.view().streamId, ...res.value };
      }
    }
    return {
      answer:
        closedElsewhere === undefined ? answer : { ...answer, closedElsewhere },
      changed,
    };
  }
}
