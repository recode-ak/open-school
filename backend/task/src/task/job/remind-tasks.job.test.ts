import { beforeEach, describe, expect, it } from 'bun:test';
import {
  RemindTasksJobDef,
  TaskModuleDef,
  type TaskState,
} from '@o-scl/domain/task';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, testAppContext, testUuid } from 'dmg-core/testing';
import { TaskRepoFake } from '../task.repo.fake';
import { RemindTasksJob } from './remind-tasks.job';

// Задание «утренняя сводка»: правило «пора» — `TaskAr.reminderDue`, отбор
// сводки, пауза и «первое» — `TaskReminders` (их ветки — тесты домена).
// Здесь — проводка: одно «сейчас» на прогон, истёкшие закрыты тихо, одна
// UoW на исполнителя, виды со своей цепочкой — из зависимостей модуля,
// «первое» по поводу считается по записанному (у второго исполнителя того же повода —
// уже не первое), повтор прогона молчит.

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 19, 4);
const ME = testUuid(50);
const OTHER = testUuid(51);
const REQUEST = 'stream.groupJoinRequest';
const OUTCOME = 'stream.outcomeDue';
const REVIEW = 'peer-review.mentorReview';
const STALLED = 'stream.studyStalled';

/** Задача в хранилище: открыта 4 сут назад, не напоминали. */
const row = (
  uuid: string,
  executorId: string,
  more: Partial<TaskState> = {},
): TaskState => ({
  uuid,
  kind: REQUEST,
  key: `case-${uuid}`,
  refs: { caseId: uuid },
  executorId,
  status: 'open',
  createdAt: NOW - 4 * DAY,
  updatedAt: NOW - 4 * DAY,
  version: 0,
  ...more,
});

let tasks: TaskRepoFake;
let ctx: ReturnType<typeof testAppContext>;

beforeEach(() => {
  tasks = new TaskRepoFake();
  ctx = testAppContext({ at: NOW });
});

const run = async () =>
  expectOk(
    await new RemindTasksJob(
      {
        app: ctx.app,
        facades: new ModuleFacades(),
        tasks,
        selfTouchedKinds: [STALLED],
      },
      TaskModuleDef,
    ).handle(Trace.forJob(RemindTasksJobDef)),
  );

/** Опубликованные события: имя и payload. */
const published = () => ctx.published.map((e) => [e.name, e.payload]);
const named = (name: string) =>
  ctx.published
    .filter((e) => e.name === name)
    .map((e) => e.payload as Record<string, unknown>);

describe('RemindTasksJob', () => {
  it('сводка — одна на исполнителя, отметка у всех её задач', async () => {
    tasks.seed(
      row(testUuid(1), ME),
      row(testUuid(2), ME, { kind: OUTCOME, createdAt: NOW - 5 * DAY }),
      row(testUuid(3), OTHER),
    );

    await run();

    expect(
      named('task.task.remindersDue').map((p) => [
        p.executorId,
        (p.tasks as { taskId: string }[]).map((t) => t.taskId),
      ]),
    ).toEqual([
      [ME, [testUuid(2), testUuid(1)]],
      [OTHER, [testUuid(3)]],
    ]);
    expect(named('task.task.reminded')).toHaveLength(3);
    expect(
      [testUuid(1), testUuid(2), testUuid(3)].map(
        (id) => tasks.restoredOrThrow(id).snapshot().remindedAt,
      ),
    ).toEqual([NOW, NOW, NOW]);
  });

  it('истёкшая задача закрыта «истекло», событие expired на задачу, в сводку не входит', async () => {
    tasks.seed(
      row(testUuid(1), ME, { kind: REVIEW, expiresAt: NOW - 60 * 60 * 1000 }),
    );

    await run();

    expect(tasks.restoredOrThrow(testUuid(1)).snapshot()).toMatchObject({
      status: 'closed',
      outcome: 'expired',
      closedAt: NOW,
    });
    expect(published()).toEqual([
      [
        'task.task.expired',
        {
          kind: REVIEW,
          key: `case-${testUuid(1)}`,
          refs: { caseId: testUuid(1) },
          executorId: ME,
        },
      ],
    ]);
  });

  it('второй прогон того же дня — ни записей, ни событий', async () => {
    tasks.seed(row(testUuid(1), ME), row(testUuid(2), OTHER));
    await run();
    const saved = tasks.saved.length;
    const events = ctx.published.length;

    await run();

    expect(tasks.saved).toHaveLength(saved);
    expect(ctx.published).toHaveLength(events);
  });

  it('у исполнителя только свежая задача и задача своей цепочки касаний — ничего', async () => {
    tasks.seed(
      row(testUuid(1), ME, { createdAt: NOW - DAY }),
      row(testUuid(2), ME, { kind: STALLED, createdAt: NOW - 20 * DAY }),
    );

    await run();

    expect(tasks.saved).toEqual([]);
    expect(published()).toEqual([]);
  });

  it('два организатора на одной заявке — две сводки, first у повода один раз', async () => {
    tasks.seed(
      row(testUuid(1), ME, { key: 'request-1' }),
      row(testUuid(2), OTHER, { key: 'request-1' }),
    );

    await run();

    expect(
      named('task.task.reminded')
        .map((p) => p.first)
        .sort(),
    ).toEqual([false, true]);
    expect(named('task.task.remindersDue')).toHaveLength(2);
  });

  it('сбой записи носителя сводки (давней задачи, она пишется первой) — failed, у исполнителя ни отметок, ни событий; другому сводка ушла; повтор даёт сводку с обеими задачами', async () => {
    tasks
      .seed(
        row(testUuid(1), ME, { createdAt: NOW - 5 * DAY }),
        row(testUuid(2), ME),
        row(testUuid(3), OTHER),
      )
      .failOn(testUuid(1));

    const report = await run();

    expect(report.failed).toBe(1);
    expect(named('task.task.remindersDue').map((p) => p.executorId)).toEqual([
      OTHER,
    ]);
    expect(named('task.task.reminded').map((p) => p.executorId)).toEqual([
      OTHER,
    ]);
    expect(
      tasks.restoredOrThrow(testUuid(2)).snapshot().remindedAt,
    ).toBeUndefined();

    // Повтор на том же хранилище без сбоя: исполнителю — сводка с обоими.
    tasks = new TaskRepoFake().seed(
      ...[1, 2, 3].map((i) => tasks.restoredOrThrow(testUuid(i)).snapshot()),
    );
    await run();

    const due = named('task.task.remindersDue');
    expect(due.map((p) => p.executorId)).toEqual([OTHER, ME]);
    expect(due[1]?.tasks).toEqual([
      expect.objectContaining({ taskId: testUuid(1) }),
      expect.objectContaining({ taskId: testUuid(2) }),
    ]);
  });

  it('сбой записи задачи после носителя — failed; сводка с обеими строками ушла, отметка и reminded только у носителя: незаписанная задача повторится в сводке после паузы, не потеряется', async () => {
    tasks
      .seed(
        row(testUuid(1), ME, { createdAt: NOW - 5 * DAY }),
        row(testUuid(2), ME),
      )
      .failOn(testUuid(2));

    expect((await run()).failed).toBe(1);
    expect(named('task.task.remindersDue')).toHaveLength(1);
    expect(named('task.task.reminded').map((p) => p.key)).toEqual([
      `case-${testUuid(1)}`,
    ]);
    expect(tasks.restoredOrThrow(testUuid(1)).snapshot().remindedAt).toBe(NOW);
    expect(
      tasks.restoredOrThrow(testUuid(2)).snapshot().remindedAt,
    ).toBeUndefined();
  });
});
