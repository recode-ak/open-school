import type * as v from 'valibot';
import type { QuestionnaireTaskRefs } from './questionnaire-tasks.const';

/** `refs` задачи «Завершить анкету». */
export type QuestionnaireCompleteRefs = v.InferOutput<
  typeof QuestionnaireTaskRefs.complete
>;

/** Анкета, по которой строится задача: то, что есть и в событии `started`, и в анкете. */
export type QuestionnaireTaskSource = {
  readonly questionnaireId: string;
  readonly respondentId: string;
  readonly ownerInfo: Readonly<Record<string, unknown>>;
};

/** Конверт задачи «Завершить анкету»: ключ, `refs` и исполнители — вход `openTasks` и задача `syncTasks`. */
export type QuestionnaireCompleteItem = {
  readonly key: string;
  readonly refs: QuestionnaireCompleteRefs;
  readonly executorIds: string[];
};
