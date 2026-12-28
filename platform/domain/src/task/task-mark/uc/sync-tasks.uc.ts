import {
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { TaskMarkArDef } from '../task-mark.ar';
import { TaskKey, TaskKind, TaskRefs } from '../task-mark.state';

/**
 * МОСТ ДО ФАЗЫ 3 работы 2026-12-27-tasks-on-polis: виды «Потоков» ещё ведут
 * задачи этой командой, а задачи уже в polis. Новых видов через неё не вести —
 * владелец зовёт операции polis сам. Реализация — `PolisTasksBridge`.
 *
 * Сверить задачи вида в polis с тем, что сейчас ждёт у владельца.
 */
export const SyncTasksUcDef = UseCaseDef.define({
  name: 'syncTasks',
  label: 'Сверить задачи вида',
  description:
    'Приводит открытые задачи вида к тому, что сейчас ждёт у владельца: открывает недостающие исполнителям задачи, закрывает лишние и задачи исполнителей, которых больше нет у их повода, с исходом «отменена»; повтор ничего не меняет.',
  type: 'command',
  aggregate: TaskMarkArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    items: v.pipe(
      v.array(
        v.object({
          key: TaskKey,
          refs: TaskRefs,
          executorIds: v.pipe(
            v.array(F.uuid('исполнителя')),
            v.description('Исполнители задачи'),
          ),
          since: v.optional(
            F.timestamp('с какого момента задача ждёт у владельца'),
          ),
          expiresAt: v.optional(
            F.timestamp(
              'до когда задача ждёт: срок вышел — задача закрывается «истекло»',
            ),
          ),
        }),
      ),
      v.description('Все поводы вида, которые сейчас ждут'),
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
  calls: [CloseAppTaskUcDef, ListAppTasksUcDef, SyncAppTasksUcDef],
});
