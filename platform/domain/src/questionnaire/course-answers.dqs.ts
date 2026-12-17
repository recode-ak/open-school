import type { ReadonlyAr } from 'dmg-core';
import type { QuestionnaireAr } from './questionnaire/questionnaire.ar';
import type { CourseAnswersView } from './questionnaire/questionnaire.types';

/**
 * DQS «ответы анкеты курса»: из анкет респондента — завершённая анкета курса
 * из списка (`ownerInfo.courseId`), поздняя по моменту завершения. Какие курсы
 * — решает вызывающий: модуль анкет курсов не толкует. Только читает.
 */
export class CourseAnswersDqs {
  constructor(
    private readonly questionnaires: readonly ReadonlyAr<QuestionnaireAr>[],
  ) {}

  /** Ответы поздней завершённой анкеты одного из курсов; нет такой — нет. */
  latest(courseIds: readonly string[]): CourseAnswersView | undefined {
    const wanted = new Set(courseIds);
    return this.questionnaires
      .map((questionnaire) => questionnaire.courseAnswers())
      .filter(
        (view): view is CourseAnswersView =>
          view !== undefined && wanted.has(view.courseId),
      )
      .reduce<CourseAnswersView | undefined>(
        (latest, view) =>
          latest === undefined || view.completedAt > latest.completedAt
            ? view
            : latest,
        undefined,
      );
  }
}
