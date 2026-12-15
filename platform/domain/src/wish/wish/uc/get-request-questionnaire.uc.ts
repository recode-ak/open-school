import { GetCoursesIncludingModuleUcDef } from '@o-scl/domain/course/contract';
import {
  CourseAnswersView,
  GetCourseAnswersUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { GetStreamUcDef, GetStudentUcDef } from '@o-scl/domain/stream/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { WishArDef } from '../wish.ar';
import { WishPolicy } from '../wish.policy';

/**
 * Анкета курса подавшего заявку в идущий поток — ментору потока, пока заявка
 * ждёт решения. Во входе только запись: поток и подавший — из неё (право
 * решает `load` → Policy, D-58); курс — из желаний человека на курс, которые
 * курс признал включающими модуль потока (то же правило, что реализация
 * желания); анкета — поздняя завершённая. Отказ — до чтения желаний, курсов
 * и анкет.
 */
export const GetRequestQuestionnaireUcDef = UseCaseDef.define({
  name: 'getRequestQuestionnaire',
  label: 'Анкета подавшего заявку',
  description:
    'Ответы анкеты курса человека, который просится в идущий поток: курс — из желаний человека, включающий модуль потока, анкета — последняя завершённая. Читает ментор потока, пока заявка ждёт решения.',
  type: 'query',
  aggregate: WishArDef,
  callers: ['user'],
  visible: true,
  policy: WishPolicy.rules.canReadRequestQuestionnaire,
  calls: [
    GetStudentUcDef,
    GetStreamUcDef,
    GetCoursesIncludingModuleUcDef,
    GetCourseAnswersUcDef,
  ],
  input: v.object({ studentId: F.uuid('записи-заявки') }),
  output: v.object({
    userId: F.uuid('подавшего заявку'),
    questionnaire: v.optional(
      v.pipe(
        CourseAnswersView,
        v.description('Анкета курса подавшего; не заполнял — нет'),
      ),
    ),
  }),
  errors: [],
});
