import {
  type ErrorOf,
  ok,
  type RejectOf,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr, StudentArDef } from './student/student.ar';
import type { StudentErrors } from './student/student.errors';

/** Отказ начала учёбы — сбой: берут только зачисленного и того, кто без шагов. */
export type StudentStartError =
  | RejectOf<typeof StudentArDef, 'activate'>
  | ErrorOf<typeof StudentErrors.STEP_ALREADY_ISSUED>;

/**
 * Студент начинает учиться: зачисленный — `activate`, без шагов (статус не
 * важен) — первый шаг потока. Одинаково для всех при запуске и для того, кто
 * записался, пока поток запускали.
 *
 * @see ./stream-launch.dcs.test.ts, ./student-finish.dcs.test.ts
 */
export class StudentStartDcs {
  constructor(
    private readonly stream: StreamAr,
    private readonly student: StudentAr,
  ) {}

  /** Изменилась ли запись; первого шага в потоке нет — менять нечего. */
  start(at: Timestamp): Result<boolean, StudentStartError> {
    const { stream, student } = this;
    const firstStepId = stream.firstStepId();
    if (firstStepId === undefined) return ok(false);
    let changed = false;
    if (student.isEnrolled()) {
      const activated = student.activate(at);
      if (!activated.ok) return activated;
      changed = true;
    }
    if (student.hasNoSteps()) {
      const issued = student.issueStep(firstStepId, at);
      if (!issued.ok) return issued;
      changed = true;
    }
    return ok(changed);
  }
}
