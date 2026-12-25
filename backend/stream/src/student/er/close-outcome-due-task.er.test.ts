import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, StubFacade, TEST_NOW } from 'dmg-core/testing';
import {
  MODULE,
  makeEnv,
  STREAM,
  STUDENT,
  USER,
} from '../uc/student-uc.fixture';
import { CloseOutcomeDueTaskEr } from './close-outcome-due-task.er';

// Т3 Ф6 П-2: задача «Пора поставить итог» уходит с итогом («решено») и с уходом
// («отменено»), по записи студента. Снятие «ждёт итога» синхронизацией
// события не даёт — его закрывает сверка.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseOutcomeDueTaskEr(
    { ...env.deps, facades: new ModuleFacades([tasks]) },
    StreamModuleDef,
  );

const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };
const envelope = <E extends { name: string; payload: unknown }>(event: E) =>
  ({
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STUDENT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  }) as const;

describe('CloseOutcomeDueTaskEr', () => {
  it.each<
    [
      string,
      () => Parameters<ReturnType<typeof er>['handle']>[0],
      'done' | 'cancelled',
    ]
  >([
    [
      'completed',
      () =>
        envelope(
          StudentEvents.completed.make({
            ...ids,
            moduleId: MODULE,
            outcome: 'not_advanced',
          }),
        ),
      'done',
    ],
    [
      'abandoned сам',
      () =>
        envelope(
          StudentEvents.abandoned.make({
            ...ids,
            who: 'self',
            cause: 'voluntary',
          }),
        ),
      'cancelled',
    ],
    [
      'abandoned платформой',
      () =>
        envelope(
          StudentEvents.abandoned.make({
            ...ids,
            who: 'platform',
            cause: 'inactivity',
          }),
        ),
      'cancelled',
    ],
  ])('%s → closeTasks задачи итога по записи', async (_, make, outcome) => {
    expectOk(await er().handle(make()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      [
        'closeTasks',
        { kind: STREAM_TASK_KINDS.outcomeDue, key: STUDENT, outcome },
      ],
    ]);
  });

  it('отказ модуля задач → ошибка реакции', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(
      await er().handle(
        envelope(
          StudentEvents.completed.make({
            ...ids,
            moduleId: MODULE,
            outcome: 'advanced',
          }),
        ),
      ),
      'SERVER_INTERNAL',
    );
  });
});
