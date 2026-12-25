import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamEvents,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { CloseTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectOk, StubFacade, TEST_NOW, testUuid } from 'dmg-core/testing';
import {
  makeEnv,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  USER,
} from '../../student/uc/student-uc.fixture';
import { CloseCompletableTaskEr } from './close-completable-task.er';

// Задача «поток можно завершить» уходит: поток завершён — «решено» всегда;
// заявка в идущий поток или возврат студента — «отменено», если поток
// больше нельзя завершить (`StreamMembersDqs.completable` по своим
// репозиториям). Повтор или опоздание события при потоке, который всё ещё
// можно завершить, задачу не закрывают.

const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(CloseTasksUcDef, () => ok({}));
});

const envelope = <E extends { name: string; payload: unknown }>(event: E) =>
  ({
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STREAM,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  }) as const;

const react = async (event: Parameters<CloseCompletableTaskEr['handle']>[0]) =>
  expectOk(
    await new CloseCompletableTaskEr(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(event),
  );

const closed = () => tasks.received.map(({ input }) => input);

const cancelled = [
  { kind: STREAM_TASK_KINDS.completable, key: STREAM, outcome: 'cancelled' },
];

/** Второй студент потока — с итогом: запись студента в потоке была. */
const graduate = () =>
  studentState('advanced', { uuid: testUuid(2), userId: testUuid(12) });

describe('CloseCompletableTaskEr', () => {
  it('поток завершён — closeTasks «решено»', async () => {
    await react(envelope(StreamEvents.completed.make({ streamId: STREAM })));

    expect(closed()).toEqual([
      { kind: STREAM_TASK_KINDS.completable, key: STREAM, outcome: 'done' },
    ]);
  });

  it('заявка в идущий поток ждёт решения — closeTasks «отменено»', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('requested'), graduate());

    await react(envelope(StudentEvents.requested.make(ids)));

    expect(closed()).toEqual(cancelled);
  });

  it('ушедший попросился обратно, просьба ждёт — closeTasks «отменено» (К-9)', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('abandoned', {
        returnRequest: { at: TEST_NOW, leftAt: TEST_NOW - 1 },
      }),
      graduate(),
    );

    await react(envelope(StudentEvents.returnRequested.make(ids)));

    expect(closed()).toEqual(cancelled);
  });

  it('студента вернули, он учится — closeTasks «отменено»', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('active'), graduate());

    await react(envelope(StudentEvents.reinstated.make(ids)));

    expect(closed()).toEqual(cancelled);
  });

  it.each([
    [
      'повтор «вернули» после нового ухода',
      () => envelope(StudentEvents.reinstated.make(ids)),
      'abandoned',
    ],
    [
      'запоздалая «заявка» — уже отклонена',
      () => envelope(StudentEvents.requested.make(ids)),
      'declined',
    ],
  ] as const)(
    '%s: поток всё ещё можно завершить — задача не закрывается',
    async (_, event, status) => {
      env.seedStreams(streamOf('active'));
      env.seedStudents(studentState(status), graduate());

      await react(event());

      expect(closed()).toEqual([]);
    },
  );

  it('потока нет — закрывается: завершать нечего', async () => {
    await react(envelope(StudentEvents.requested.make(ids)));

    expect(closed()).toEqual(cancelled);
  });
});
