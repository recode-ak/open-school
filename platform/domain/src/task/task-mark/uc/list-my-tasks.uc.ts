import { ListPersonTasksUcDef } from '@o-scl/domain/projects/contract';
import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskKey, TaskKind, TaskView } from '../task-mark.state';

/**
 * Открытые задачи человека по одной, давние первыми, и запрошенная страница
 * (`MyTasksDqs`). Задачи читаются из polis; он молчит — `SERVICE_UNAVAILABLE`,
 * а не пустой список. Дана задача (`task`) и она среди своих — её страница,
 * иначе `page`. Исполнитель — субъект, входа исполнителя нет, поэтому Policy —
 * `allowAll`; гостя отсекает `callers`.
 */
export const ListMyTasksUcDef = UseCaseDef.define({
  name: 'listMyTasks',
  label: 'На мне',
  description:
    'Одна открытая задача вызывающего на страницу, давние первыми: число задач, фактическая страница (за краем — последняя) и задача страницы. Истёкшие (срок задачи наступил) не отдаются и не считаются.',
  type: 'query',
  aggregate: TaskMarkArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({
    page: v.optional(v.pipe(F.int('Номер страницы с нуля'), v.minValue(0))),
    task: v.pipe(
      v.optional(v.object({ kind: TaskKind, key: TaskKey })),
      v.description('Задача, на которой открыть список'),
    ),
  }),
  output: v.object({
    total: v.pipe(F.int('Число открытых задач'), v.minValue(0)),
    page: v.pipe(
      F.int('Фактическая страница: за краем — последняя, пусто — 0'),
      v.minValue(0),
    ),
    task: v.pipe(
      v.optional(TaskView),
      v.description('Задача страницы; задач нет — поля нет'),
    ),
  }),
  errors: [],
  calls: [ListPersonTasksUcDef],
});

/** Выход `listMyTasks`: число задач, фактическая страница и задача страницы. */
export type MyTasksPage = OutputOf<typeof ListMyTasksUcDef>;
