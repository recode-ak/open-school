import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream/contract';
import { SyncTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testUuid } from 'dmg-core/testing';
import { studentState } from '../../student/uc/student-uc.fixture';
import {
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  START,
  state,
} from '../uc/stream-uc.fixture';
import { SyncStreamTasksJob } from './sync-stream-tasks.job';

// Сверка задач по потокам (при старте и раз в сутки, тихо): «пора запустить» —
// потоки в наборе, которым пора (`StreamAr.isStartDue`), `since` — момент
// «пора» (`StreamAr.startDueAt`); решение, что открыть и закрыть, — у модуля
// задач (`syncTasks`). Старт фикстуры — 01.06.2026 17:00 по школе, «пора» — с
// 09:00 школы (04:00 UTC), часы стенда — 15:00 школы.

const A = testUuid(1);
const B = testUuid(2);
const DAY = 24 * 60 * 60 * 1000;
const DUE = Date.UTC(2026, 5, 1, 4);

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(SyncTasksUcDef, () =>
    ok({ opened: 0, closed: 0 }),
  );
});

const run = async () =>
  expectOk(
    await new SyncStreamTasksJob(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncStreamTasksJobDef)),
  );

/** Вызовы `syncTasks` одного вида: ветки вида сверяются независимо. */
const synced = (kind: string = STREAM_TASK_KINDS.startDue) =>
  tasks.received
    .filter(({ input }) => (input as { kind: string }).kind === kind)
    .map(({ def, input }) => [def.name, input] as const);

describe('SyncStreamTasksJob', () => {
  it('потоки в наборе, которым пора, — один syncTasks вида: ключ и refs — поток, ментор, since — момент «пора»; не пора и идущий — не в списке', async () => {
    env.streams.seed(
      state('enrollment', { uuid: A }),
      state('enrollment', {
        uuid: B,
        mentorId: OTHER_ID,
        startDate: START - DAY,
      }),
      state('enrollment', { uuid: testUuid(3), startDate: START + DAY }),
      state('active', { uuid: testUuid(4) }),
    );

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(synced()).toEqual([
      [
        'syncTasks',
        {
          kind: STREAM_TASK_KINDS.startDue,
          items: [
            {
              key: A,
              refs: { streamId: A },
              executorIds: [MENTOR_ID],
              since: DUE,
            },
            {
              key: B,
              refs: { streamId: B },
              executorIds: [OTHER_ID],
              since: DUE - DAY,
            },
          ],
        },
      ],
    ]);
  });

  it.each([
    {
      case: 'что-то изменила — строка info с числами и видом',
      opened: 1,
      closed: 1,
      logged: 1,
    },
    { case: 'без перемен — лога нет', opened: 0, closed: 0, logged: 0 },
  ])('сверка $case', async ({ opened, closed, logged }) => {
    tasks.answer(SyncTasksUcDef, () => ok({ opened, closed }));

    await run();

    const infos = env.ctx.logs.filter(
      (l) => l.level === 'info' && l.source === 'syncStreamTasks',
    );
    // По строке на вид: «пора запустить» и «можно завершить».
    expect(infos).toHaveLength(logged * 2);
  });

  it('ждущих нет — пустой список тоже сверяется: так закрываются задачи, которые больше не ждут', async () => {
    env.streams.seed(state('active'));

    await run();

    expect(synced()).toEqual([
      ['syncTasks', { kind: STREAM_TASK_KINDS.startDue, items: [] }],
    ]);
  });
});

// Ветка «можно завершить» (SC-6, К-15): идущие потоки, где была хоть одна
// запись студента, никто больше не учится и заявок нет
// (`StreamMembersDqs.completable` — ветки в его тесте), записи — одним
// `findByStreams`; конверт — `CompletableTask`, без `since`: момента ухода в
// записях нет.
describe('SyncStreamTasksJob — «можно завершить»', () => {
  const record = (
    n: number,
    streamId: string,
    status: Parameters<typeof studentState>[0],
  ) =>
    studentState(status, {
      uuid: testUuid(100 + n),
      userId: testUuid(200 + n),
      streamId,
    });

  it('идущие потоки, которые можно завершить, — в items; где кто-то учится, ждёт заявка, записей нет, и потоки в наборе и завершённые — нет', async () => {
    const [C, D, E, F] = [3, 4, 5, 6].map((n) => testUuid(n)) as [
      string,
      string,
      string,
      string,
    ];
    env.streams.seed(
      state('active', { uuid: A }),
      state('active', { uuid: B, mentorId: OTHER_ID }),
      state('active', { uuid: C }),
      state('active', { uuid: D }),
      state('active', { uuid: E }),
      state('enrollment', { uuid: F }),
      state('completed', { uuid: testUuid(7) }),
    );
    env.students.seed(
      record(1, A, 'advanced'),
      record(2, A, 'abandoned'),
      record(3, B, 'abandoned'),
      record(4, C, 'advanced'),
      record(5, C, 'active'),
      record(6, D, 'advanced'),
      record(7, D, 'requested'),
      record(8, F, 'abandoned'),
      record(9, testUuid(7), 'advanced'),
    );
    const byStreams: (readonly string[])[] = [];
    const findByStreams = env.students.findByStreams;
    env.students.findByStreams = async (ids) => {
      byStreams.push(ids);
      return findByStreams(ids);
    };

    await run();

    expect(synced(STREAM_TASK_KINDS.completable)).toEqual([
      [
        'syncTasks',
        {
          kind: STREAM_TASK_KINDS.completable,
          items: [
            { key: A, refs: { streamId: A }, executorIds: [MENTOR_ID] },
            { key: B, refs: { streamId: B }, executorIds: [OTHER_ID] },
          ],
        },
      ],
    ]);
    expect(byStreams).toEqual([[A, B, C, D, E]]);
  });

  it('можно завершить нечего — пустой список тоже сверяется', async () => {
    env.streams.seed(state('active'));

    await run();

    expect(synced(STREAM_TASK_KINDS.completable)).toEqual([
      ['syncTasks', { kind: STREAM_TASK_KINDS.completable, items: [] }],
    ]);
  });
});
