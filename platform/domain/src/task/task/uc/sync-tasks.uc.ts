import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskArDef } from '../task.ar';
import { TaskKind, TaskRefs, TaskState } from '../task.state';

/**
 * Сверить задачи вида: открытые задачи приводятся к тому, что сейчас ждёт у
 * владельца (`TaskSyncDcs`). Зовёт модуль-владелец из задания, людям и UI
 * команда закрыта (`callers: ['system']`).
 */
export const SyncTasksUcDef = UseCaseDef.define({
  name: 'syncTasks',
  label: 'Сверить задачи вида',
  description:
    'Приводит открытые задачи вида к тому, что сейчас ждёт у владельца: открывает недостающие исполнителям дела, закрывает лишние и задачи исполнителей, которых больше нет у их дела, с исходом «отменена»; повтор ничего не меняет.',
  type: 'command',
  aggregate: TaskArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    items: v.pipe(
      v.array(
        v.object({
          key: TaskState.entries.key,
          refs: TaskRefs,
          executorIds: v.pipe(
            v.array(F.uuid('исполнителя')),
            v.description('Исполнители дела'),
          ),
          since: v.optional(
            F.timestamp('с какого момента дело ждёт у владельца'),
          ),
          expiresAt: v.optional(
            F.timestamp(
              'до когда дело ждёт: срок вышел — дело закрывается «истекло»',
            ),
          ),
        }),
      ),
      v.description('Все дела вида, которые сейчас ждут'),
    ),
  }),
  output: v.object({
    opened: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Сколько задач открыто'),
    ),
    closed: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(0),
      v.description('Сколько задач закрыто'),
    ),
  }),
  errors: [],
});
