import { beforeEach, describe, expect, it } from 'bun:test';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream';
import { SyncTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, type InputOf, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade } from 'dmg-core/testing';
import {
  LISTED,
  makeEnv,
  OTHER_PARTICIPANT,
  OTHER_USER,
  PARTICIPANT,
  participantState,
  T0,
  USER,
  withSchool,
} from '../group-participant-uc.fixture';
import { SyncOrganizerTasksJob } from './sync-organizer-tasks.job';

// Задание собирает ждущее (заявки — репозиторий, участники без основания —
// `GroupOutsidersDqs`) и зовёт `syncTasks` по одному разу на вид от системы
// задания; организаторы школы — исполнители каждой задачи. Ветки сверки —
// `TaskSyncDcs`; кто «без основания» — его DQS.

const ORGANIZER = '31313131-3131-4313-8313-313131313131';
const OTHER_ORGANIZER = '41414141-4141-4414-8414-414141414141';
const REQUESTED_AT = T0 - 3 * 86_400_000;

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
    await new SyncOrganizerTasksJob(
      {
        ...withSchool(env, {
          organizerIds: () => [ORGANIZER, OTHER_ORGANIZER],
        }),
        facades: new ModuleFacades([tasks]),
      },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncOrganizerTasksJobDef)),
  );

const inputs = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);

describe('SyncOrganizerTasksJob', () => {
  it('ждущая заявка и участник без основания — два вызова syncTasks от системы задания', async () => {
    env.participants.seed(
      participantState({
        request: { status: 'pending', requestedAt: REQUESTED_AT },
      }),
      participantState({
        uuid: OTHER_PARTICIPANT,
        userId: OTHER_USER,
        outsider: LISTED,
      }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 2, failed: 0 });
    expect(inputs()).toEqual([
      [
        'syncTasks',
        {
          kind: STREAM_TASK_KINDS.groupJoinRequest,
          items: [
            {
              key: PARTICIPANT,
              refs: { participantId: PARTICIPANT, userId: USER },
              since: REQUESTED_AT,
              executorIds: [ORGANIZER, OTHER_ORGANIZER],
            },
          ],
        },
      ],
      [
        'syncTasks',
        {
          kind: STREAM_TASK_KINDS.groupOutsider,
          items: [
            {
              key: OTHER_PARTICIPANT,
              refs: { participantId: OTHER_PARTICIPANT, userId: OTHER_USER },
              since: T0,
              executorIds: [ORGANIZER, OTHER_ORGANIZER],
            },
          ],
        },
      ],
    ]);
    expect(tasks.received.map((r) => r.caller.kind)).toEqual([
      'system',
      'system',
    ]);
  });

  it('ждущего нет — два вызова с пустыми items: так закрываются задачи, которые больше не ждут', async () => {
    const report = await run();

    expect(report).toEqual({ processed: 2, failed: 0 });
    expect(
      tasks.received.map(({ input }) => {
        const { kind, items } = input as InputOf<typeof SyncTasksUcDef>;
        return [kind, items];
      }),
    ).toEqual([
      [STREAM_TASK_KINDS.groupJoinRequest, []],
      [STREAM_TASK_KINDS.groupOutsider, []],
    ]);
  });

  it('фасад отказал по первому виду — второй вызван, отчёт {processed: 1, failed: 1} и запись в лог', async () => {
    tasks.answer(SyncTasksUcDef, (input) =>
      input.kind === STREAM_TASK_KINDS.groupJoinRequest
        ? CoreErrors.SERVER_INTERNAL.err()
        : ok({ opened: 0, closed: 0 }),
    );

    const report = await run();

    expect(report).toEqual({ processed: 1, failed: 1 });
    expect(tasks.received).toHaveLength(2);
    expect(env.ctx.logs.some((l) => l.level === 'error')).toBe(true);
  });

  it('сверка что-то изменила — строка info с числами и видом; без перемен лога нет', async () => {
    tasks.answer(SyncTasksUcDef, (input) =>
      ok(
        input.kind === STREAM_TASK_KINDS.groupJoinRequest
          ? { opened: 2, closed: 1 }
          : { opened: 0, closed: 0 },
      ),
    );

    await run();

    const infos = env.ctx.logs.filter(
      (l) => l.level === 'info' && l.source === 'syncOrganizerTasks',
    );
    expect(infos).toEqual([
      expect.objectContaining({
        message: 'Сверка задач: открыто 2, закрыто 1',
        meta: { kind: STREAM_TASK_KINDS.groupJoinRequest },
      }),
    ]);
  });
});
