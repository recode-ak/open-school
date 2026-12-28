import { TaskKind } from '@o-scl/domain/task/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StudentArDef } from '../student.ar';

/**
 * Получатели вести ждущему (SC-4): ментору напомнили о задаче записи
 * (`task.task-mark.reminded`), а запись всё ещё ждёт — её человек. Вид задачи вне
 * `STREAM_WAIT_TASK_KINDS`, записи нет или уже не ждёт — пусто. Ждёт ли —
 * вопрос `StudentAr.waitDays`, запись не пишется (ревью Ф2, V1/V8). Выход —
 * массив объектов: так его читают получатели `from: 'query'` в `dmg-ui`.
 * `allowAll`: вызывает только система.
 */
export const ListCaseWaitersUcDef = UseCaseDef.define({
  name: 'listCaseWaiters',
  label: 'Кто ждёт по задаче',
  description:
    'Человек записи, которая всё ещё ждёт решения по задаче ментора — заявке в поток, просьбе вернуться или итогу; задача другого вида или уже решено — пусто.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    refs: v.pipe(
      v.record(v.string(), v.string()),
      v.description('Ссылки задачи: у задач записи — studentId'),
    ),
  }),
  output: v.pipe(
    v.array(
      v.object({
        userId: v.pipe(
          F.uuid('получателя'),
          v.description('Человек записи, которая ждёт'),
        ),
      }),
    ),
    v.description('Ждущий по задаче; не ждёт или чужой вид — пусто'),
  ),
  errors: [],
});
