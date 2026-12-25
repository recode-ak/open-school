import * as v from 'valibot';
import { QuestionnaireTaskRefs } from './questionnaire-tasks.const';
import type {
  QuestionnaireCompleteItem,
  QuestionnaireTaskSource,
} from './questionnaire-tasks.types';

/**
 * Конверт задачи «Завершить анкету» — одно правило для реакции на `started` и
 * сверки: ключ — анкета, исполнитель — её респондент, `refs` — анкета и курс
 * владельца, если `ownerInfo.courseId` — id курса по схеме `refs` (тот же
 * ключ, что в выборке анкет по курсу); иначе курса в `refs` нет — карточка
 * задачи не разбирает `refs` с курсом не по схеме.
 */
export class QuestionnaireCompleteTask {
  private constructor() {}

  static of({
    questionnaireId,
    respondentId,
    ownerInfo,
  }: QuestionnaireTaskSource): QuestionnaireCompleteItem {
    const courseId = ownerInfo.courseId;
    return {
      key: questionnaireId,
      refs: v.is(
        QuestionnaireTaskRefs.complete.entries.courseId.wrapped,
        courseId,
      )
        ? { questionnaireId, courseId }
        : { questionnaireId },
      executorIds: [respondentId],
    };
  }
}
