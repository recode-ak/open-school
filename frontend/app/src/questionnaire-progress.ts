import type { RespondentQuestion } from '@o-scl/domain/questionnaire/contract';

/**
 * Прогресс анкеты для экранов и уведомлений: сколько вопросов осталось.
 * Позиция вопроса на маршруте — с 1; текущий вопрос ещё не отвечен и входит
 * в остаток. Одно место на напоминание, карточку задачи и экран желания.
 *
 * @see ./questionnaire-progress.test.ts
 */
export class QuestionnaireProgress {
  private constructor() {}

  /** Сколько вопросов осталось, считая текущий. */
  static remaining(
    question: Pick<RespondentQuestion, 'index' | 'total'>,
  ): number {
    return question.total - question.index + 1;
  }
}
