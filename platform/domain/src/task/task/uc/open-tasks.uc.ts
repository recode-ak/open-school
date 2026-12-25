import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskArDef } from '../task.ar';
import { TaskEvents } from '../task.events';
import { TaskKind, TaskRefs, TaskState } from '../task.state';

/**
 * Открыть задачу исполнителям: у кого открытой задачи этого вида и ключа нет —
 * новая, у кого есть — обновлены `refs` и срок, возраст задачи прежний
 * (`TaskOpeningDcs`). Новая задача — событие «задача открыта», если во входе
 * нет `quiet`: тихо ли, решает владелец (задача о собственном действии
 * исполнителя или о том, о чём он только что получил другое сообщение).
 * Зовёт модуль-владелец из своей реакции, людям и UI команда закрыта
 * (`callers: ['system']`).
 */
export const OpenTasksUcDef = UseCaseDef.define({
  name: 'openTasks',
  label: 'Открыть задачи',
  description:
    'Открывает задачу вида и ключа каждому исполнителю: новая задача тому, у кого её нет, обновлённые идентификаторы — тому, у кого она уже открыта.',
  type: 'command',
  aggregate: TaskArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    key: TaskState.entries.key,
    refs: TaskRefs,
    executorIds: v.pipe(
      v.array(F.uuid('исполнителя')),
      v.description('Исполнители задачи'),
    ),
    quiet: v.optional(
      F.boolean(
        'Тихо: без события «задача открыта» — задача о собственном действии исполнителя или о том, о чём ему в тот же миг сообщено другим сообщением',
      ),
    ),
    expiresAt: v.optional(
      F.timestamp(
        'до когда задача ждёт: срок вышел — задача закрывается «истекло»',
      ),
    ),
  }),
  output: v.object({}),
  errors: [],
  emits: [TaskEvents.opened],
});
