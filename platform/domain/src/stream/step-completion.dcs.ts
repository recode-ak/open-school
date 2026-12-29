import { type ErrorOf, ok, type Result, type Timestamp } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import type { StepPlace } from './stream/stream.types';
import type { StudentAr } from './student/student.ar';
import { StudentErrors } from './student/student.errors';
import type { CompletionResult } from './student/student.types';

export type StepCompletionError =
  | ErrorOf<typeof StudentErrors.STEP_NOT_IN_STREAM>
  | ErrorOf<typeof StudentErrors.STUDY_CLOSED>
  | ErrorOf<typeof StudentErrors.SESSION_REQUIRED>
  | ErrorOf<typeof StudentErrors.STEP_NOT_ISSUED>
  | ErrorOf<typeof StudentErrors.STEP_NOT_CURRENT>
  | ErrorOf<typeof StudentErrors.STEP_ALREADY_ISSUED>;

/** Уровень перехода после шага: следующий шаг, урок или проект. */
function transitionAfter(
  place: StepPlace,
  nextStepId: string,
): CompletionResult {
  if (place.lastInLesson && place.lastLessonInProject) {
    return {
      level: 'project',
      currentStepId: nextStepId,
      completedProjectId: place.projectId,
    };
  }
  if (place.lastInLesson) {
    return {
      level: 'lesson',
      currentStepId: nextStepId,
      completedLessonId: place.lessonId,
    };
  }
  return { level: 'step', currentStepId: nextStepId };
}

/**
 * Завершение шага студентом в потоке: меняет студента по снимку контента
 * потока и определяет уровень перехода (шаг, урок, проект, поток).
 */
export class StepCompletionDcs {
  constructor(
    private readonly stream: StreamAr,
    private readonly student: StudentAr,
  ) {}

  /**
   * Завершает шаг и выдаёт ближайший незавершённый после него (зачтённые
   * синхронизацией пропускаются); место шага спрашивается до
   * `student.completeStep` (шаг вне потока — отказ раньше «не выдан»). Повтор —
   * `already_completed`, кроме «хвоста» снимка (`issueTail`); дальше незавершённых
   * нет — уровень `stream`, исход указывает ментор.
   */
  completeStep(
    stepId: string,
    at: Timestamp,
  ): Result<CompletionResult, StepCompletionError> {
    const place = this.stream.stepPlace(stepId);
    if (place === undefined) {
      return StudentErrors.STEP_NOT_IN_STREAM.err();
    }
    const nextStepId = this.firstOpenAfter(stepId);
    const done = this.student.completeStep(stepId, nextStepId, at);
    if (!done.ok) return done;
    if (done.value === 'already_completed') {
      return this.issueTail(place, at);
    }
    if (done.value === 'finished' || nextStepId === undefined) {
      return ok({ level: 'stream', completed: true });
    }
    return ok(transitionAfter(place, nextStepId));
  }

  /**
   * «Хвост» снимка: если текущий шаг студента завершён, а ближайший
   * незавершённый после него не выдан — выдаёт его (так же выводятся
   * застрявшие перед зачтённым шагом), уровень перехода — по месту
   * завершённого шага `place`. Иначе — обычный `already_completed`.
   */
  issueTail(
    place: StepPlace,
    at: Timestamp,
  ): Result<CompletionResult, StepCompletionError> {
    const current = this.student.currentStepId();
    const already: Result<CompletionResult, never> = ok({
      level: 'already_completed',
      currentStepId: current,
    });
    if (!this.student.hasCompleted(current)) return already;
    const tailStepId = this.firstOpenAfter(current);
    if (tailStepId === undefined || this.student.hasIssued(tailStepId)) {
      return already;
    }
    const issued = this.student.issueStep(tailStepId, at);
    if (!issued.ok) return issued;
    return ok(transitionAfter(place, tailStepId));
  }

  /** Первый шаг снимка после `stepId`, ещё не завершённый студентом. */
  private firstOpenAfter(stepId: string): string | undefined {
    return this.stream
      .stepsAfter(stepId)
      .find((id) => !this.student.hasCompleted(id));
  }
}
