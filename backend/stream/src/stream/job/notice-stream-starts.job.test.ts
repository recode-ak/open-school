import { beforeEach, describe, expect, it } from 'bun:test';
import {
  NoticeStreamStartsJobDef,
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { OpenTasksUcDef, TaskModuleDef } from '@o-scl/domain/task/contract';
import { CoreErrors, type InputOf, ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { expectOk, StubFacade, testUuid } from 'dmg-core/testing';
import {
  MENTOR_ID,
  makeEnv,
  OTHER_ID,
  START,
  state,
} from '../uc/stream-uc.fixture';
import { NoticeStreamStartsJob } from './notice-stream-starts.job';

// Задание дня старта (09:00 по школе): потоки в наборе, которым пора
// (`StreamAr.isStartDue`, ветки — `stream.ar.start-due.test.ts`), — каждому
// `openTasks` громко (без `quiet`), конверт — `StartDueTask`. Старт фикстуры —
// 01.06.2026 17:00 по школе, часы стенда — 15:00 школы того же дня.

const A = testUuid(1);
const B = testUuid(2);
const DAY = 24 * 60 * 60 * 1000;

let env: ReturnType<typeof makeEnv>;
let tasks: StubFacade<typeof TaskModuleDef>;

beforeEach(() => {
  env = makeEnv();
  tasks = new StubFacade(TaskModuleDef).answer(OpenTasksUcDef, () => ok({}));
});

const run = async () =>
  expectOk(
    await new NoticeStreamStartsJob(
      { ...env.deps, facades: new ModuleFacades([tasks]) },
      StreamModuleDef,
    ).handle(Trace.forJob(NoticeStreamStartsJobDef)),
  );

const opened = () =>
  tasks.received.map(({ def, input }) => [def.name, input] as const);

describe('NoticeStreamStartsJob', () => {
  it('поток в наборе, пора — openTasks громко: вид, ключ и refs — поток, исполнитель — ментор потока', async () => {
    env.streams.seed(state('enrollment', { uuid: A }));

    expect(await run()).toEqual({ processed: 1, failed: 0 });

    expect(opened()).toEqual([
      [
        'openTasks',
        {
          kind: STREAM_TASK_KINDS.startDue,
          key: A,
          refs: { streamId: A },
          executorIds: [MENTOR_ID],
        },
      ],
    ]);
  });

  it('день старта не наступил, поток идёт или завершён — задачи нет', async () => {
    env.streams.seed(
      state('enrollment', { uuid: A, startDate: START + DAY }),
      state('active', { uuid: B }),
      state('completed', { uuid: testUuid(3) }),
    );

    expect(await run()).toEqual({ processed: 0, failed: 0 });

    expect(opened()).toEqual([]);
  });

  it('сбой openTasks у одного потока не останавливает другие', async () => {
    env.streams.seed(
      state('enrollment', { uuid: A }),
      state('enrollment', { uuid: B, mentorId: OTHER_ID }),
    );
    tasks.answer(OpenTasksUcDef, ({ key }) =>
      key === A ? CoreErrors.SERVER_INTERNAL.err() : ok({}),
    );

    expect(await run()).toEqual({ processed: 1, failed: 1 });

    expect(
      opened().map(
        // `received` не типизирован по Def: заглушка отвечает только на `openTasks`
        ([, input]) => (input as InputOf<typeof OpenTasksUcDef>).key,
      ),
    ).toEqual([A, B]);
  });
});
