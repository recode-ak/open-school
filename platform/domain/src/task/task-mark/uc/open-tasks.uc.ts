import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskKey, TaskKind, TaskRefs } from '../task-mark.state';

/**
 * МОСТ ДО ФАЗЫ 3 работы 2026-12-27-tasks-on-polis: виды «Потоков» ещё ведут
 * задачи этой командой, а задачи уже в polis. Новых видов через неё не вести —
 * владелец зовёт операции polis сам. Реализация — `PolisTasksBridge`.
 *
 * Открыть задачу людям в polis: нет открытой с этим видом и ключом — новая, есть
 * — обновлены люди, `refs` и срок, возраст прежний. Нет никого — ничего не
 * делает: пустой повод закроет сверка.
 */
export const OpenTasksUcDef = UseCaseDef.define({
  name: 'openTasks',
  label: 'Открыть задачи',
  description:
    'Открывает задачу вида и ключа каждому исполнителю: новая задача тому, у кого её нет, обновлённые идентификаторы — тому, у кого она уже открыта.',
  type: 'command',
  aggregate: TaskMarkArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    key: TaskKey,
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
  errors: OpenAppTaskUcDef.errors,
  calls: [OpenAppTaskUcDef],
});
