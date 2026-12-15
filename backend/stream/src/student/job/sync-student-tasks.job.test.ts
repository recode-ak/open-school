import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStudentTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testUuid } from 'dmg-core/testing';
import {
  DAY,
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  OTHER_STREAM,
  STREAM,
  streamOf,
  studentState,
  T0,
} from '../uc/student-uc.fixture';
import { SyncStudentTasksJob } from './sync-student-tasks.job';

// Задание собирает ждущие заявки в идущий поток (репозиторий), находит
// ментора каждого потока и зовёт `syncTasks` по одному разу на вид от
// системы задания. Конверт дела — `EnrollmentRequestTask`; ветки сверки —
// `TaskSyncDcs`.

const GONE_STREAM = testUuid(90);
const REQ_A = testUuid(1);
const REQ_B = testUuid(2);
const USER_A = testUuid(11);
const USER_B = testUuid(12);
const AT_A = T0 - 3 * DAY;
const AT_B = T0 - DAY;

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(
    streamOf('active'),
    streamOf('active', { uuid: OTHER_STREAM, mentorId: OTHER_ID }),
  );
  tasks = new StubFacade(TaskModuleDef).answer(SyncTasksUcDef, () =>
    ok({ opened: 0, closed: 0 }),
  );
});

const run = async () =>
  expectOk(
    await new SyncStudentTasksJob(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncStudentTasksJobDef)),
  );

const inputs = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);

describe('SyncStudentTasksJob', () => {
  it('ждущие заявки двух потоков — один syncTasks вида: ключ, refs, ментор своего потока, since — подача', async () => {
    env.seedStudents(
      studentState('requested', {
        uuid: REQ_A,
        userId: USER_A,
        enrolledAt: AT_A,
      }),
      studentState('requested', {
        uuid: REQ_B,
        userId: USER_B,
        streamId: OTHER_STREAM,
        enrolledAt: AT_B,
      }),
      studentState('active', { uuid: testUuid(3) }),
      studentState('declined', { uuid: testUuid(4) }),
      studentState('enrolled', { uuid: testUuid(5) }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 1, failed: 0 });
    expect(inputs()).toEqual([
      [
        'syncTasks',
        {
          kind: STREAM_TASK_KINDS.enrollmentRequest,
          items: [
            {
              key: REQ_A,
              refs: { studentId: REQ_A, userId: USER_A, streamId: STREAM },
              executorIds: [MENTOR_ID],
              since: AT_A,
            },
            {
              key: REQ_B,
              refs: {
                studentId: REQ_B,
                userId: USER_B,
                streamId: OTHER_STREAM,
              },
              executorIds: [OTHER_ID],
              since: AT_B,
            },
          ],
        },
      ],
    ]);
    expect(tasks.received[0]?.caller.kind).toBe('system');
  });

  it('заявка без потока — пропуск', async () => {
    env.seedStudents(
      studentState('requested', { uuid: REQ_A, streamId: GONE_STREAM }),
    );

    await run();

    expect(inputs()).toEqual([
      ['syncTasks', { kind: STREAM_TASK_KINDS.enrollmentRequest, items: [] }],
    ]);
  });

  it('заявок нет — syncTasks с пустым списком: так закрываются решённые без события', async () => {
    const report = await run();

    expect(report).toEqual({ processed: 1, failed: 0 });
    expect(inputs()).toEqual([
      ['syncTasks', { kind: STREAM_TASK_KINDS.enrollmentRequest, items: [] }],
    ]);
  });

  it('отказ syncTasks — в отчёте {processed: 0, failed: 1} и запись в лог', async () => {
    tasks.answer(SyncTasksUcDef, () => CoreErrors.SERVER_INTERNAL.err());

    const report = await run();

    expect(report).toEqual({ processed: 0, failed: 1 });
    expect(env.ctx.logs.some((l) => l.level === 'error')).toBe(true);
  });

  it.each([
    {
      case: 'что-то изменила — строка info с числами и видом',
      opened: 2,
      closed: 1,
      logged: 1,
    },
    { case: 'без перемен — лога нет', opened: 0, closed: 0, logged: 0 },
  ])('сверка $case', async ({ opened, closed, logged }) => {
    tasks.answer(SyncTasksUcDef, () => ok({ opened, closed }));

    await run();

    const infos = env.ctx.logs.filter(
      (l) => l.level === 'info' && l.source === 'syncStudentTasks',
    );
    expect(infos).toEqual(
      Array.from({ length: logged }, () =>
        expect.objectContaining({
          message: `Сверка задач: открыто ${opened}, закрыто ${closed}`,
          meta: { kind: STREAM_TASK_KINDS.enrollmentRequest },
        }),
      ),
    );
  });
});
