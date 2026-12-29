import { beforeEach, describe, expect, it } from 'bun:test';
import { ListTasksUcDef } from '@o-scl/domain/projects/contract';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
  SyncStreamTasksJobDef,
} from '@o-scl/domain/stream';
import { CoreErrors, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { studentState } from '../../student/uc/student-uc.fixture';
import {
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  START,
  state,
  T0,
} from '../uc/stream-uc.fixture';
import { SyncStreamTasksJob } from './sync-stream-tasks.job';

// Сверка дел по потокам: задание собирает потоки, записи и задачи их полисов.
// Что ждёт — `StreamTasks`, порядок шагов и журнал — `AppTaskSyncer` (их
// тесты). Старт фикстуры — 01.06.2026 17:00 по школе, часы — 15:00 того же дня.

const [A, B, C] = [testUuid(1), testUuid(2), testUuid(3)];
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const BEGUN = {
  action: 'complete' as const,
  by: MENTOR_ID,
  ...{ at: T0, calledAt: T0 },
};
const { startDue, completable } = STREAM_TASK_KINDS;

let env: ReturnType<typeof makeEnv>;
let polis: AppTasksFake;

beforeEach(() => {
  env = makeEnv();
  polis = new AppTasksFake();
});

const run = async () =>
  expectOk(
    await new SyncStreamTasksJob(
      { ...env.deps, facades: new ModuleFacades([polis.facade]) },
      StreamModuleDef,
    ).handle(Trace.forJob(SyncStreamTasksJobDef)),
  );
const opened = () =>
  polis.opened().map(({ kind, key, personIds }) => [kind, key, ...personIds]);
const polisOf = (streamId: string) =>
  new DerivedPolisIds(env.deps.polis.id, streamId).polisId;
/** Дело, как его держит polis: свой полис, прежний миг. */
const lying = (streamId: string) => ({
  ...{ personIds: [MENTOR_ID], polisId: polisOf(streamId), since: 1 },
  refs: { streamId },
});
const warned = () =>
  env.ctx.logs.filter(({ level }) => level === 'warn').map((it) => it.meta);
const ended = (n: number, streamId: string, completedAt = T0 - HOUR) =>
  studentState('advanced', {
    uuid: testUuid(100 + n),
    userId: testUuid(200 + n),
    streamId,
    completedAt,
  });

describe('SyncStreamTasksJob', () => {
  it('пора запустить и можно завершить — каждому ментору своё, громко, под одной очередью', async () => {
    env.streams.seed(
      state('enrollment', { uuid: A }),
      state('enrollment', { uuid: B, startDate: START + DAY }),
      state('active', { uuid: C, mentorId: OTHER_ID }),
    );
    env.students.seed(ended(1, C), ended(2, A));

    expect(await run()).toEqual({ processed: 2, failed: 0 });

    expect(opened()).toEqual([
      [startDue, A, MENTOR_ID],
      [completable, C, OTHER_ID],
    ]);
    expect(polis.opened().map(({ polisId }) => polisId)).toEqual([
      polisOf(A),
      polisOf(C),
    ]);
    for (const [name, input] of polis.written) {
      if (name === 'syncAppTasks') expect(input).not.toHaveProperty('quiet');
    }
    expect(env.deps.taskTurns.taken).toEqual(['tasks']);
  });

  it('полис держит чужое дело — «Завершить поток» снято; держали только закрытые — открыто', async () => {
    env.streams.seed(
      state('active', { uuid: A }),
      state('active', { uuid: B }),
    );
    env.students.seed(ended(1, A, T0 - DAY), ended(2, B, T0 - DAY));
    const review = { kind: 'peer-review.mentorReview', personIds: [MENTOR_ID] };
    polis.seed(
      { ...review, key: 'а', polisId: polisOf(A) },
      { kind: completable, key: A, personIds: [MENTOR_ID] },
      {
        ...{ ...review, key: 'б', polisId: polisOf(B) },
        closed: { outcome: 'done', at: T0 - HOUR },
      },
    );

    await run();

    expect(opened()).toEqual([
      [review.kind, 'а', MENTOR_ID],
      [completable, B, MENTOR_ID],
    ]);
    expect(polis.opened().at(-1)).toMatchObject({ since: T0 - HOUR });
  });

  it('задачи одного полиса не прочитаны — его дело как есть, остальные сверены, в журнале поток', async () => {
    env.streams.seed(
      state('enrollment', { uuid: A }),
      state('active', { uuid: B }),
      state('active', { uuid: C }),
    );
    env.students.seed(ended(1, B), ended(2, C));
    polis.seed({ kind: completable, key: C, ...lying(C) });
    polis.facade.answer(ListTasksUcDef, ({ polisId }) =>
      polisId === polisOf(C)
        ? CoreErrors.SERVER_INTERNAL.err()
        : (ok([]) as never),
    );

    expect(await run()).toEqual({ processed: 2, failed: 1 });

    expect(opened()).toEqual([
      [completable, C, MENTOR_ID],
      [startDue, A, MENTOR_ID],
      [completable, B, MENTOR_ID],
    ]);
    expect(warned()).toEqual([{ streamId: C, code: 'SERVER_INTERNAL' }]);
  });

  it('в полисе открыли и закрыли чужую задачу — «Завершить поток» прежнее, второй вести нет', async () => {
    env.streams.seed(state('active', { uuid: A }));
    env.students.seed(ended(1, A, T0 - DAY));
    await run();
    polis.seed({
      ...{ kind: 'чужая', key: 'х', personIds: [OTHER_ID] },
      polisId: polisOf(A),
      closed: { outcome: 'done', at: T0 - HOUR },
    });
    const [before] = polis.opened();

    await run();

    expect(polis.opened()).toEqual(before ? [before] : []);
    expect(polis.written.map(([name]) => name)).not.toContain('closeAppTask');
  });

  it('завершать нечего — задачи полисов не читаем, лишние дела закрыты', async () => {
    env.streams.seed(state('active', { uuid: A }));
    env.students.seed(ended(1, A), {
      ...ended(2, A),
      status: 'active',
      completedAt: undefined,
    });
    polis.seed(
      { kind: completable, key: A, personIds: [MENTOR_ID] },
      { kind: startDue, key: A, personIds: [MENTOR_ID] },
    );

    await run();

    expect(opened()).toEqual([]);
    expect(
      polis.facade.received.filter(({ def }) => def.name === 'listTasks'),
    ).toEqual([]);
  });

  it.each([
    [
      'потока',
      () => env.streams.seed(state('active', { uuid: C, begun: BEGUN })),
    ],
    [
      'студента',
      () => {
        env.streams.seed(state('active', { uuid: C }));
        const act = { ...BEGUN, action: 'drop' } as const;
        env.students.seed(
          studentState('active', {
            uuid: testUuid(9),
            streamId: C,
            begun: act,
          }),
        );
      },
    ],
  ])(
    'зависло начатое действие %s — его дело как есть, остальные потоки сверены',
    async (_, seed) => {
      env.streams.seed(
        state('enrollment', { uuid: A }),
        state('active', { uuid: B }),
      );
      env.students.seed(ended(1, B));
      seed();
      polis.seed({ kind: completable, key: C, ...lying(C) });

      expect(await run()).toEqual({ processed: 2, failed: 0 });

      expect(opened()).toEqual([
        [completable, C, MENTOR_ID],
        [startDue, A, MENTOR_ID],
        [completable, B, MENTOR_ID],
      ]);
    },
  );

  it('начато действие студента набора — «Запустить поток» всё равно сверено', async () => {
    env.streams.seed(state('enrollment', { uuid: A }));
    const begun = { ...BEGUN, action: 'drop' } as const;
    env.students.seed(
      studentState('enrolled', { uuid: testUuid(9), streamId: A, begun }),
    );

    await run();

    expect(opened()).toEqual([[startDue, A, MENTOR_ID]]);
  });

  it('начато дольше часа — предупреждение с id; час — ещё нет', async () => {
    const at = T0 - HOUR;
    env.streams.seed(
      state('enrollment', { uuid: A, begun: { ...BEGUN, at: at - 1 } }),
      state('enrollment', { uuid: B, begun: { ...BEGUN, at } }),
    );

    await run();

    expect(opened()).toEqual([]);
    expect(warned()).toEqual([{ streamId: A }]);
  });
});
