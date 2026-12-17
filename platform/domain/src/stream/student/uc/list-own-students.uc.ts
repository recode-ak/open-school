import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamView } from '../../stream/stream.ar';
import { StudentArDef, StudentView } from '../student.ar';

/**
 * Свои записи вызывающего — записи студента во всех потоках: живые и
 * законченные — итогом или уходом. Субъект берётся из вызова
 * (`this.subject(caller)`), `userId` во входе нет: чужую запись запросить
 * нельзя по построению — поэтому `allowAll`.
 * Порядок — правило `OwnStudentDqs.ordered()`; запись без найденного потока
 * не пропадает (отдаётся без `stream`).
 */
export const ListOwnStudentsUcDef = UseCaseDef.define({
  name: 'listOwnStudents',
  label: 'Мои записи',
  description:
    'Все записи вызывающего с потоками: живая первой, затем свежие сверху; законченные итогом или уходом тоже.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({}),
  output: v.pipe(
    v.array(
      v.object({
        student: v.pipe(StudentView, v.description('Запись вызывающего')),
        stream: v.pipe(v.optional(StreamView), v.description('Поток записи')),
      }),
    ),
    v.description('Записи вызывающего с потоками'),
  ),
  errors: [],
});
