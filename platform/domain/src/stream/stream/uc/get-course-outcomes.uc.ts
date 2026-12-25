import { CourseErrors, GetCourseUcDef } from '@o-scl/domain/course/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { CourseOutcomesVo } from '../../course-outcomes.types';
import { StreamArDef } from '../stream.ar';

/**
 * Чем кончилась учёба по курсу — числами. Читает любой (`allowAll`), как
 * `getCourseUsage`: ни имён, ни идентификаторов людей в ответе нет. Сборка —
 * `CourseOutcomesDqs`.
 */
export const GetCourseOutcomesUcDef = UseCaseDef.define({
  name: 'getCourseOutcomes',
  label: 'Итоги курса',
  description:
    'Чем кончилась учёба по курсу: сколько начали и с каким исходом. Только законченные потоки; идущие, набор и заявки не посчитаны.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user', 'guest'],
  policy: allowAll,
  calls: [GetCourseUcDef],
  input: v.object({ courseId: F.uuid('курса') }),
  output: CourseOutcomesVo,
  errors: [CourseErrors.NOT_FOUND],
});
