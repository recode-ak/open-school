import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef, StudentView } from '../student.ar';

/**
 * Запись студента по id — системное чтение для соседних модулей (желания:
 * право ментора на анкету подавшего заявку). Записи нет — пустой ответ, не
 * ошибка. `allowAll`: людям UC закрыт объявлением `callers`.
 */
export const GetStudentUcDef = UseCaseDef.define({
  name: 'getStudent',
  label: 'Запись студента',
  description:
    'Запись студента в потоке по идентификатору — для соседних модулей; записи нет — пусто.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({ studentId: F.uuid('записи студента') }),
  output: v.object({
    student: v.pipe(v.optional(StudentView), v.description('Запись студента')),
  }),
  errors: [],
});
