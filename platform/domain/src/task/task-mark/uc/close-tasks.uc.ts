import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskKey, TaskKind, TaskOutcome } from '../task-mark.state';

/**
 * МОСТ ДО ФАЗЫ 3 работы 2026-12-27-tasks-on-polis: виды «Потоков» ещё ведут
 * задачи этой командой, а задачи уже в polis. Новых видов через неё не вести —
 * владелец зовёт операции polis сам. Реализация — `PolisTasksBridge`.
 *
 * Закрыть задачу в polis у всех, кого она ждёт. Открытой нет — ничего не меняется.
 */
export const CloseTasksUcDef = UseCaseDef.define({
  name: 'closeTasks',
  label: 'Закрыть задачи',
  description:
    'Закрывает открытые задачи вида и ключа у всех исполнителей с указанным исходом; закрытые не трогает.',
  type: 'command',
  aggregate: TaskMarkArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    key: TaskKey,
    outcome: TaskOutcome,
  }),
  output: v.object({}),
  errors: [],
  calls: [CloseAppTaskUcDef],
});
