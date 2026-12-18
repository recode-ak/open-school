import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef, StudentView } from '../student.ar';
import { ReturnRequestVo } from '../student.state';

/**
 * Своя запись пользователя в потоке. Запись выбирает `OwnStudentDqs` (самая
 * новая по `enrolledAt`); записи нет — пустой ответ, не ошибка. `allowAll`:
 * спрашивают только про себя, id записи во входе нет — поэтому и причина
 * отказа по своей просьбе вернуться отдаётся здесь, а не в виде записи.
 */
export const GetStudentInStreamUcDef = UseCaseDef.define({
  name: 'getStudentInStream',
  label: 'Запись студента в потоке',
  description:
    'Запись вызывающего в потоке с исходом и выбором «что дальше» и своя просьба вернуться (ждёт, прошлый отказ); записи нет — пусто.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.object({
    student: v.pipe(
      v.optional(StudentView),
      v.description('Запись вызывающего в потоке'),
    ),
    returnRequest: v.optional(
      v.pipe(
        v.object({
          pendingAt: v.optional(F.timestamp('подачи ждущей просьбы вернуться')),
          lastDecline: v.optional(ReturnRequestVo.entries.declined),
        }),
        v.description(
          'Своя просьба вернуться: ждёт — дата подачи; прошлый отказ ментора — дата и причина; просьб не было — поля нет',
        ),
      ),
    ),
  }),
  errors: [],
});
