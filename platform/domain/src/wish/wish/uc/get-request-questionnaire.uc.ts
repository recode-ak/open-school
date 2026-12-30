import { GetCoursesIncludingModuleUcDef } from '@o-scl/domain/course/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  GetStudentUcDef,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { CourseAnswersView } from '../../round/course-answers.types';
import { WishArDef } from '../wish.ar';

/**
 * Анкета курса подавшего заявку. Во входе только запись: поток и подавший — из
 * неё, курс — из желаний человека на курс, которые курс признал включающими
 * модуль потока (то же правило, что у реализации желания). Законченная анкета в
 * polis открыта всем, поэтому `allowAll`.
 */
export const GetRequestQuestionnaireUcDef = UseCaseDef.define({
  name: 'getRequestQuestionnaire',
  label: 'Анкета подавшего заявку',
  description:
    'Ответы анкеты курса человека, который просился в поток: курс — из желаний человека, включающий модуль потока, анкета — последняя законченная. Читает любой.',
  type: 'query',
  aggregate: WishArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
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
  errors: [StudentErrors.NOT_FOUND, StreamErrors.NOT_FOUND],
});
