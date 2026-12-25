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

// П-3: задачи простоя уходят по событиям записи — таблица брифа § 5.5:
// «решено» — решение исполнителя задачи, остальное — «отменено»; «Напомнить позже» не
// закрывает задачу студента.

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
    // красный: мутация `who === 'self' || who === 'platform'` (`close-idle-tasks.er.ts:65`)
    [
      'abandoned платформой (запись «перестал учиться»)',
      () =>
        envelope(
          StudentEvents.abandoned.make({
            ...ids,
            who: 'platform',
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

// Пауза в учёбе: взятие и продление паузы — решение исполнителя задачи
// «Учёба стоит» (студент); задача ментора отменяется.
describe('CloseIdleTasksEr — пауза', () => {
  const pause = { until: T0, lastDay: '2026-06-01', number: 1 };

  it.each<[string, () => Parameters<ReturnType<typeof er>['handle']>[0]]>([
    [
      'pauseTaken',
      () => envelope(StudentEvents.pauseTaken.make({ ...ids, ...pause })),
    ],
    [
      'pauseExtended',
      () =>
        envelope(
          StudentEvents.pauseExtended.make({
            ...ids,
            ...pause,
            wasLastDay: '2026-05-31',
            extensions: 1,
          }),
        ),
    ],
  ])('%s → «Учёба стоит» решено, «не занимается» отменено', async (_, make) => {
    expectOk(await er().handle(make()));

    expect(tasks.received.map(({ def, input }) => [def.name, input])).toEqual([
      ['closeTasks', { kind: studyStalled, key: STUDENT, outcome: 'done' }],
      ['closeTasks', { kind: studentIdle, key: STUDENT, outcome: 'cancelled' }],
    ]);
  });
});
