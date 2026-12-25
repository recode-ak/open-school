import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamEvents,
  StreamModuleDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectOk, StubFacade, TEST_NOW, testUuid } from 'dmg-core/testing';
import {
  MENTOR_ID,
  MODULE,
  makeEnv,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  USER,
} from '../../student/uc/student-uc.fixture';
import { OpenCompletableTaskEr } from './open-completable-task.er';

// Последний мешавший решён — задача «поток можно завершить» ментору громко
// (`openTasks` без `quiet`): после итога, ухода, отклонения заявки и запуска
// (все записанные ушли до старта). Мешают ещё — ничего. Правило «можно» —
// `StreamMembersDqs.completable` (ветки — его тест); здесь — проводка: поток
// и записи из своих репозиториев, конверт `CompletableTask`.

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const envelope = <E extends { name: string; payload: unknown }>(event: E) =>
  ({
    ...event,
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: STUDENT,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  }) as const;

const ids = { studentId: STUDENT, userId: USER, streamId: STREAM };

const events = {
  completed: () =>
    envelope(
      StudentEvents.completed.make({
        ...ids,
        moduleId: MODULE,
        outcome: 'advanced',
      }),
    ),
  abandoned: () =>
    envelope(
      StudentEvents.abandoned.make({
        ...ids,
        who: 'self',
        cause: 'voluntary',
      }),
    ),
  requestDeclined: () =>
    envelope(
      StudentEvents.requestDeclined.make({ ...ids, reason: 'Мест нет' }),
    ),
  returnDeclined: () =>
    envelope(
      StudentEvents.returnDeclined.make({
        ...ids,
        reason: 'Поток ушёл вперёд',
      }),
    ),
  launched: () => envelope(StreamEvents.launched.make({ streamId: STREAM })),
};

const react = async (event: keyof typeof events) =>
  expectOk(
    await new OpenCompletableTaskEr(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(events[event]()),
  );

const calls = () => tasks.received.map(({ def, input }) => [def.name, input]);

const opened = [
  [
    'openTasks',
    {
      kind: STREAM_TASK_KINDS.completable,
      key: STREAM,
      refs: { streamId: STREAM },
      executorIds: [MENTOR_ID],
    },
  ],
];

describe('OpenCompletableTaskEr', () => {
  it('итог последнему — openTasks громко', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('advanced'),
      studentState('abandoned', { uuid: testUuid(2), userId: testUuid(12) }),
    );

    await react('completed');

    expect(calls()).toEqual(opened);
  });

  it('ушёл последний учащийся — openTasks громко', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('abandoned'));

    await react('abandoned');

    expect(calls()).toEqual(opened);
  });

  it('отклонена последняя заявка — openTasks громко', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('declined'),
      studentState('not_advanced', { uuid: testUuid(2), userId: testUuid(12) }),
    );

    await react('requestDeclined');

    expect(calls()).toEqual(opened);
  });

  it('отклонена последняя просьба вернуться — openTasks громко', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('abandoned', {
        returnRequest: {
          at: TEST_NOW - 2,
          leftAt: TEST_NOW - 3,
          declined: { at: TEST_NOW - 1, reason: 'Поток ушёл вперёд' },
        },
      }),
      studentState('advanced', { uuid: testUuid(2), userId: testUuid(12) }),
    );

    await react('returnDeclined');

    expect(calls()).toEqual(opened);
  });

  it('запуск, все записанные ушли до старта — openTasks громко', async () => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(studentState('abandoned'));

    await react('launched');

    expect(calls()).toEqual(opened);
  });

  it.each([
    ['итог не последнему — кто-то ещё учится', 'completed', 'active'],
    ['ушёл не последний — кто-то зачислен', 'abandoned', 'enrolled'],
    [
      'отклонена не последняя заявка — ждёт ещё одна',
      'requestDeclined',
      'requested',
    ],
  ] as const)('%s — ничего', async (_, event, other) => {
    env.seedStreams(streamOf('active'));
    env.seedStudents(
      studentState('advanced'),
      studentState(other, { uuid: testUuid(2), userId: testUuid(12) }),
    );

    await react(event);

    expect(calls()).toEqual([]);
  });

  it('запуск, записей студентов не было — задачи нет', async () => {
    env.seedStreams(streamOf('active'));

    await react('launched');

    expect(calls()).toEqual([]);
  });

  it('потока нет — модуль задач не зовётся', async () => {
    env.seedStudents(studentState('advanced'));

    await react('completed');

    expect(calls()).toEqual([]);
  });
});
