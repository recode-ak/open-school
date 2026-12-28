import type * as v from 'valibot';
import type { QuestionnaireTaskRefs } from './questionnaire-tasks.const';

/** `refs` задачи «Завершить анкету». */
export type QuestionnaireCompleteRefs = v.InferOutput<
  typeof QuestionnaireTaskRefs.complete
>;
