import { beforeEach, describe, expect, it } from 'bun:test';
import { TaskNoticeEvents } from '@o-scl/domain/projects/contract';
import { TaskModuleDef } from '@o-scl/domain/task';

import { expectErr, expectOk, TEST_NOW, testUuid } from 'dmg-core/testing';
import { makeTaskEnv, QUIET, REQUEST, type TaskEnv } from '../../task.fixture';
import { TellNewTaskEr } from './tell-new-task.er';

// Весть polis «задача досталась человеку» → «Новая задача» один раз. Пока весть
// шла, дело могли закрыть, поэтому оно перечитывается.

const ME = testUuid(50);
const OTHER = testUuid(51);
const TASK = testUuid(701);

let env: TaskEnv;

beforeEach(() => {
  env = makeTaskEnv();
  env.polis.seed({
    kind: REQUEST,
    key: 'case-1',
    refs: { participantId: 'p' },
    personIds: [ME],
  });
});

const tell = (
  more: { kind?: string; personId?: string; taskId?: string } = {},
) =>
  new TellNewTaskEr(env.deps, TaskModuleDef).handleUnclaimed({
    ...TaskNoticeEvents.opened.make({
      app: 'open-school',
      taskId: TASK,
      polisId: testUuid(900),
      personId: ME,
      kind: REQUEST,
      key: 'case-1',
      refs: {},
      ...more,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: TASK,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  });

describe('TellNewTaskEr', () => {
  it('дело открыто и ждёт меня — «Новая задача»; повтор вести молчит', async () => {
    expectOk(await tell());
    expectOk(await tell());

    expect(env.named('opened')).toEqual([
      {
        kind: REQUEST,
        key: 'case-1',
        refs: { participantId: 'p' },
        executorId: ME,
      },
    ]);
  });

  it('дело закрыли и открыли заново — это новая задача, и о ней говорят', async () => {
    expectOk(await tell());
    env.polis.tasks[0]!.closed = { outcome: 'declined' };
    env.polis.seed({ kind: REQUEST, key: 'case-1', personIds: [ME] });

    expectOk(await tell({ taskId: testUuid(702) }));

    expect(env.named('opened')).toHaveLength(2);
  });

  it('пока весть шла, дело закрыли — молчим', async () => {
    env.polis.tasks[0]!.closed = { outcome: 'done' };

    expectOk(await tell());

    expect(env.marks.saved).toEqual([]);
  });

  it.each([
    ['человека из дела сняли', { personId: OTHER }],
    ['урок', { kind: 'study.lesson' }],
    ['незнакомый вид', { kind: 'Что-то новое' }],
    ['дело, которое он начал сам', { kind: QUIET }],
    ['поручение человека', { kind: undefined }],
    ['задачи нет', { taskId: testUuid(799) }],
  ])('%s — молчим', async (_, more) => {
    expectOk(await tell(more));

    expect(env.marks.saved).toEqual([]);
  });

  it('polis молчит — отказ: читатель шины повторит', async () => {
    env.polis.silence();

    expectErr(await tell(), 'SERVICE_UNAVAILABLE');
  });

  it('приём вести — в очереди tasks: сводка и сверка его не обгонят', async () => {
    expectOk(await tell());

    expect(env.taskTurns.taken).toEqual(['tasks']);
  });
});
