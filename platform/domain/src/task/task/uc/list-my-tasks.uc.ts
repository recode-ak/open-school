import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskArDef } from '../task.ar';
import { TaskKind, TaskState, TaskView } from '../task.state';

/**
 * Мои задачи по одной: открытые задачи вызывающего, давние первыми, и
 * запрошенная страница (`MyTasksDqs`); дано дело (`task`) и оно среди своих
 * открытых — его страница, иначе `page`. Исполнитель — субъект, входа
 * исполнителя нет, поэтому Policy — `allowAll`; гостя отсекает `callers`.
 */
export const ListMyTasksUcDef = UseCaseDef.define({
  name: 'listMyTasks',
  label: 'Мои задачи',
  description:
    'Одна открытая задача вызывающего на страницу, давние первыми: число задач, фактическая страница (за краем — последняя) и задача страницы.',
  type: 'query',
  aggregate: TaskArDef,
  callers: ['user'],
  visible: true,
  policy: allowAll,
  input: v.object({
    page: v.optional(v.pipe(F.int('Номер страницы с нуля'), v.minValue(0))),
    task: v.pipe(
      v.optional(v.object({ kind: TaskKind, key: TaskState.entries.key })),
      v.description('Дело, на котором открыть список'),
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
});

/** Выход `listMyTasks`: число задач, фактическая страница и задача страницы. */
export type MyTasksPage = OutputOf<typeof ListMyTasksUcDef>;
