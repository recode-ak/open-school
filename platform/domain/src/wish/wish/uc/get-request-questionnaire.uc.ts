import { GetCoursesIncludingModuleUcDef } from '@o-scl/domain/course/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  GetStudentUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { CourseAnswersView } from '../../round/course-answers.types';
import { WishArDef } from '../wish.ar';
import { WishPolicy } from '../wish.policy';

/**
 * Анкета курса подавшего заявку. Во входе только запись: поток и подавший — из
 * неё, курс — из желаний человека на курс, которые курс признал включающими
 * модуль потока (то же правило, что у реализации желания). Читают организатор
 * школы и сам подавший — всегда, ментор потока — пока заявка ждёт (D-OS-32);
 * отказ — до чтения желаний, курсов и ответов и одинаков, есть запись или нет.
 */
export const GetRequestQuestionnaireUcDef = UseCaseDef.define({
  name: 'getRequestQuestionnaire',
  label: 'Анкета подавшего заявку',
  description:
    'Ответы анкеты курса человека, который просился в поток: курс — из желаний человека, включающий модуль потока, анкета — последняя законченная. Читают сам подавший и организатор школы, а ментор потока — пока заявка ждёт решения.',
  type: 'query',
  aggregate: WishArDef,
  callers: ['user'],
  visible: true,
  policy: WishPolicy.rules.canReadRequestQuestionnaire,
  calls: [
    GetStudentUcDef,
    GetStreamUcDef,
    GetCoursesIncludingModuleUcDef,
    ListPersonAnswersUcDef,
  ],
  input: v.object({ studentId: F.uuid('записи-заявки') }),
  output: v.object({
    userId: F.uuid('подавшего заявку'),
    questionnaire: v.pipe(
      v.optional(CourseAnswersView),
      v.description('Анкета курса подавшего; нет — не заполнял'),
    ),
  }),
  errors: [StudentErrors.NOT_FOUND],
});
