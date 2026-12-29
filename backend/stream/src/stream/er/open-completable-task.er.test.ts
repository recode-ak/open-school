import { beforeEach, describe, expect, it } from 'bun:test';
import { TaskNoticeEvents } from '@o-scl/domain/projects/contract';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  MENTOR_ID,
  makeEnv,
  STREAM,
  streamOf,
  studentState,
  T0,
} from '../../student/uc/student-uc.fixture';
import { OpenCompletableTaskEr } from './open-completable-task.er';

// Весть polis «задача закрыта»: держало последнее дело — ментору «Завершить
// поток» сразу, а не через час. Правило — `StreamTasks.completable` (его тест).

const HOUR = 3_600_000;
const REVIEW = 'peer-review.mentorReview';

let env: ReturnType<typeof makeEnv>;
let polis: AppTasksFake;
let polisId: string;

beforeEach(() => {
  env = makeEnv(T0 + 3 * HOUR);
  polis = new AppTasksFake();
  polisId = new DerivedPolisIds(env.deps.polis.id, STREAM).polisId;
  env.seedStreams(streamOf('active'));
  env.seedStudents(studentState('advanced', { completedAt: T0 }));
  polis.seed({
    ...{ kind: REVIEW, key: 'о', personIds: [MENTOR_ID], polisId },
    closed: { outcome: 'done', at: T0 + 2 * HOUR },
  });
});

const settled = (more: { polisId?: string; kind?: string } = {}) =>
  new OpenCompletableTaskEr(
    { ...env.deps, facades: new ModuleFacades([polis.facade]) },
    StreamModuleDef,
  ).handleUnclaimed({
    ...TaskNoticeEvents.settled.make({
      app: 'open-school',
      taskId: testUuid(701),
      polisId,
      outcome: 'done',
      kind: REVIEW,
      key: 'о',
      ...more,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: T0,
    aggregateId: testUuid(701),
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  });

describe('OpenCompletableTaskEr', () => {
  it('закрыто последнее, что держало, — ментору «Завершить поток» громко, в очереди дел', async () => {
    expectOk(await settled());

    expect(polis.written).toMatchObject([
      [
        'openAppTask',
        {
          kind: STREAM_TASK_KINDS.completable,
          key: STREAM,
          personIds: [MENTOR_ID],
          since: T0 + 2 * HOUR,
        },
      ],
    ]);
    expect(polis.written[0]?.[1]).not.toHaveProperty('quiet');
    expect(env.deps.taskTurns.taken).toEqual(['tasks']);
  });

  it('весть о задаче человека — так же', async () => {
    polis.tasks.length = 0;

    expectOk(await settled({ kind: undefined }));

    expect(polis.written).toHaveLength(1);
  });

  it('держит другое — дела нет', async () => {
    polis.seed({ kind: REVIEW, key: 'ещё', personIds: [MENTOR_ID], polisId });

    expectOk(await settled());

    expect(polis.written).toEqual([]);
  });

  it.each([
    ['сам «Завершить поток»', { kind: STREAM_TASK_KINDS.completable }],
    ['полис не потока', { polisId: testUuid(900) }],
  ])('весть не о том: %s — polis не читали', async (_, more) => {
    expectOk(await settled(more));

    expect(polis.facade.received).toEqual([]);
  });

  it('polis молчит — отказ реакции: дело откроет сверка', async () => {
    polis.silence();

    expectErr(await settled(), 'SERVICE_UNAVAILABLE');
  });
});
