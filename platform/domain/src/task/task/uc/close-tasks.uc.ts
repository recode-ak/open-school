import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskArDef } from '../task.ar';
import { TaskKind, TaskOutcome, TaskState } from '../task.state';

/**
 * Закрыть задачу у всех исполнителей: открытые задачи вида и ключа получают
 * исход. Открытых нет — ничего не пишется. Зовёт модуль-владелец из своей
 * реакции (`callers: ['system']`).
 */
export const CloseTasksUcDef = UseCaseDef.define({
  name: 'closeTasks',
  label: 'Закрыть задачи',
  description:
    'Закрывает открытые задачи вида и ключа у всех исполнителей с указанным исходом; закрытые не трогает.',
  type: 'command',
  aggregate: TaskArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    key: TaskState.entries.key,
    outcome: TaskOutcome,
  }),
  output: v.object({}),
  errors: [],
});
