import type { AppTask } from '@o-scl/domain/projects/contract';
import type { ReadonlyAr } from 'dmg-core';
import * as v from 'valibot';
import type { QuestionnaireAr } from './questionnaire/questionnaire.ar';
import {
  QUESTIONNAIRE_TASK_KINDS,
  QuestionnaireTaskRefs,
} from './questionnaire-tasks.const';
import type { QuestionnaireCompleteRefs } from './questionnaire-tasks.types';

/**
 * Правило «что ждёт» у анкет — одно для команд и сверки: начатая обычная анкета
 * ждёт своего отвечающего с мига начала. Приглашение и likert-анкета делом не
 * становятся. Дело лежит в полисе школы, и текст видят все: в нём нет ни имени,
 * ни темы.
 *
 * @see ./questionnaire-complete-task.test.ts
 */
export class QuestionnaireCompleteTask {
  constructor(private readonly schoolPolisId: string) {}

  waiting(questionnaire: ReadonlyAr<QuestionnaireAr>): AppTask[] {
    const { uuid, kind, status, respondentId, createdAt } =
      questionnaire.view();
    if (kind !== 'standard' || status !== 'in_progress') return [];
    return [
      {
        kind: QUESTIONNAIRE_TASK_KINDS.complete,
        key: uuid,
        text: 'Завершить анкету',
        refs: QuestionnaireCompleteTask.refsOf(questionnaire),
        personIds: [respondentId],
        polisId: this.schoolPolisId,
        since: createdAt,
      },
    ];
  }

  /** Курс — если владелец анкеты назвал id курса: карточка разбирает по схеме. */
  private static refsOf(
    questionnaire: ReadonlyAr<QuestionnaireAr>,
  ): QuestionnaireCompleteRefs {
    const { questionnaireId, ownerInfo } = questionnaire.ref();
    const { courseId } = ownerInfo;
    const { wrapped } = QuestionnaireTaskRefs.complete.entries.courseId;
    return v.is(wrapped, courseId)
      ? { questionnaireId, courseId }
      : { questionnaireId };
  }
}
