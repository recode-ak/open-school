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
  T0,
  USER,
} from '../uc/student-uc.fixture';
import { CloseIdleTasksEr } from './close-idle-tasks.er';

// П-3: дела простоя уходят по событиям записи — таблица брифа § 5.5:
// «решено» — решение исполнителя дела, остальное — «отменено»; «Оставить» не
// закрывает дело студента.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const er = () =>
  new CloseIdleTasksEr(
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

const { studyStalled, studentIdle } = STREAM_TASK_KINDS;
type Close = [kind: string, outcome: 'done' | 'cancelled'];

describe('CloseIdleTasksEr', () => {
  it.each<
    [string, () => Parameters<ReturnType<typeof er>['handle']>[0], Close[]]
  >([
    [
      'studyResumed',
      () => envelope(StudentEvents.studyResumed.make(ids)),
      [
        [studyStalled, 'done'],
        [studentIdle, 'cancelled'],
      ],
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
      [
        [studyStalled, 'done'],
        [studentIdle, 'cancelled'],
      ],
    ],
    [
      'abandoned ментором',
      () =>
        envelope(
          StudentEvents.abandoned.make({
            ...ids,
            who: 'mentor',
            cause: 'inactivity',
          }),
        ),
      [
        [studyStalled, 'cancelled'],
        [studentIdle, 'cancelled'],
      ],
    ],
    [
      'completed',
      () =>
        envelope(
          StudentEvents.completed.make({
            ...ids,
            moduleId: MODULE,
            outcome: 'advanced',
          }),
        ),
      [
        [studyStalled, 'cancelled'],
        [studentIdle, 'cancelled'],
      ],
    ],
    [
      'programFinished',
      () => envelope(StudentEvents.programFinished.make(ids)),
      [
        [studyStalled, 'cancelled'],
        [studentIdle, 'cancelled'],
      ],
    ],
    [
      'mentorKept',
      () => envelope(StudentEvents.mentorKept.make({ ...ids, until: T0 })),
      [[studentIdle, 'done']],
    ],
  ])('%s → closeTasks по записи', async (_, make, closes) => {
    expectOk(await er().handle(make()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual(
      closes.map(([kind, outcome]) => [
        'closeTasks',
        { kind, key: STUDENT, outcome },
      ]),
    );
  });

  it('отказ модуля задач → ошибка реакции', async () => {
    tasks.answer(CloseTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    expectErr(
      await er().handle(envelope(StudentEvents.studyResumed.make(ids))),
      'SERVER_INTERNAL',
    );
  });
});
