import { ok, type Result, type Timestamp } from 'dmg-core';
import { StepCompletionDcs } from './step-completion.dcs';
import type { StreamAr } from './stream/stream.ar';
import type { StudentAr } from './student/student.ar';
import { StudentIdleFacts } from './student-idle-facts';
import { StudentReinstatementDcs } from './student-reinstatement.dcs';
import { StudentStartDcs } from './student-start.dcs';

/**
 * Завершение начатого действия, когда polis его подтвердил: школьная половина
 * дописывается тем методом записи, который это действие и начинал, — моментом
 * и автором из «начатого». Операция и разбор завершают одинаково. Поток —
 * перечитанный: пока запись начата, он не меняется, но мог до этого.
 *
 * @see ./student-finish.dcs.test.ts
 */
export class StudentFinishDcs {
  constructor(
    private readonly stream: StreamAr,
    private readonly student: StudentAr,
  ) {}

  finish(): void {
    const finished = this.transition();
    if (finished.ok) return;
    // biome-ignore lint/plugin: ERR-01: недостижимо — возможность перехода проверена при `begin`, а другой перемены с тех пор не было
    throw new Error(`Запись ${this.student.uuid}: начатое не завершается`);
  }

  private transition(): Result<unknown, unknown> {
    const { stream, student } = this;
    const begun = student.begun();
    if (begun === undefined) {
      // biome-ignore lint/plugin: ERR-01: недостижимо — завершают только начатую запись
      throw new Error(`Запись ${student.uuid}: завершать нечего`);
    }
    const { action, at, by = '', stepId = '' } = begun;
    const moduleId = stream.moduleId();
    switch (action) {
      case 'enroll':
        student.confirmEnroll(moduleId);
        return this.start(at);
      case 'reenroll': {
        const enrolled = student.reenroll(moduleId, at);
        return enrolled.ok ? this.start(at) : enrolled;
      }
      case 'approve': {
        // Снимок не меняется, пока запись начата (`noBegunStudents`)
        const first = stream.firstStepId() ?? student.currentStepId();
        return student.approve(first, moduleId, at);
      }
      case 'reinstate':
        return new StudentReinstatementDcs(stream, student).reinstate(at);
      case 'drop':
        return student.drop(at);
      case 'abandon':
        return student.recordLapse(at, StudentIdleFacts.of(stream, student));
      case 'advance':
        return student.complete('advanced', moduleId, by, at);
      case 'notAdvance':
        return student.complete('not_advanced', moduleId, by, at);
      case 'markUnfinished':
        return student.complete('unfinished', moduleId, by, at);
      case 'completeStep':
        return new StepCompletionDcs(stream, student).completeStep(stepId, at);
    }
  }

  /** Записался вовремя, а поток успели запустить: учится сразу. */
  private start(at: Timestamp): Result<unknown, unknown> {
    const { stream, student } = this;
    if (!stream.isRunning()) return ok();
    return new StudentStartDcs(stream, student).start(at);
  }
}
