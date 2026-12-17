import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { QuestionnaireArDef } from '../questionnaire.ar';
import { CourseAnswersView } from '../questionnaire.types';

/**
 * Ответы анкеты курса — для модуля-владельца анкеты, который сам решил право
 * читающего (желания: ментор заявки). Какие курсы — решает вызывающий: модуль
 * анкет курсов не толкует. `allowAll`: людям UC закрыт объявлением `callers`.
 */
export const GetCourseAnswersUcDef = UseCaseDef.define({
  name: 'getCourseAnswers',
  label: 'Ответы анкеты курса',
  description:
    'Ответы человека по вопросам последней завершённой анкеты одного из курсов — для модуля-владельца, который сам решил право читающего.',
  type: 'query',
  aggregate: QuestionnaireArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    respondentId: F.uuid('респондента'),
    courseIds: v.pipe(
      v.array(F.uuid('курса')),
      v.minLength(1, 'Нужен хотя бы один курс'),
      v.description('Курсы, анкеты которых подходят'),
    ),
  }),
  output: v.object({
    questionnaire: v.optional(
      v.pipe(
        CourseAnswersView,
        v.description(
          'Поздняя завершённая обычная анкета одного из курсов; нет — нет',
        ),
      ),
    ),
  }),
  errors: [],
});
