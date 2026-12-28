import { beforeEach, describe, expect, it } from 'bun:test';
import { TaskNoticeEvents } from '@o-scl/domain/projects/contract';
import { TaskModuleDef } from '@o-scl/domain/task';
import { expectOk, TEST_NOW, testUuid } from 'dmg-core/testing';
import { makeTaskEnv, REVIEW, type TaskEnv } from '../../task.fixture';
import { TellExpiredTaskEr } from './tell-expired-task.er';

// Весть polis «задача закрыта» с исходом expired → каждому, кого она ждала.

const ME = testUuid(50);
const OTHER = testUuid(51);
const TASK = testUuid(701);

let env: TaskEnv;

beforeEach(() => {
  env = makeTaskEnv();
  env.polis.seed({
    kind: REVIEW,
    key: 'window-1',
    refs: { campaignId: 'window-1' },
    personIds: [ME, OTHER],
    closed: { outcome: 'expired' },
  });
});

const tell = (more: { kind?: string; outcome?: string } = {}) =>
  new TellExpiredTaskEr(env.deps, TaskModuleDef).handleUnclaimed({
    ...TaskNoticeEvents.settled.make({
      app: 'open-school',
      taskId: TASK,
      polisId: testUuid(900),
      outcome: 'expired',
      kind: REVIEW,
      key: 'window-1',
      ...more,
    }),
    eventId: crypto.randomUUID(),
    occurredAt: TEST_NOW,
    aggregateId: TASK,
    cause: { kind: 'request', requestId: 'r-1' },
    correlationId: 'c-1',
  });

describe('TellExpiredTaskEr', () => {
  it('срок вышел — по событию каждому; повтор вести молчит', async () => {
    expectOk(await tell());
    expectOk(await tell());

    expect(env.named('expired')).toEqual(
      [ME, OTHER].map((executorId) => ({
        kind: REVIEW,
        key: 'window-1',
        refs: { campaignId: 'window-1' },
        executorId,
      })),
    );
  });

  it.each([
    ['решена', { outcome: 'done' }],
    ['отменена', { outcome: 'cancelled' }],
    ['исход, которого школа не знает', { outcome: 'became' }],
    ['чужой вид', { kind: 'study.lesson' }],
  ])('%s — молчим', async (_, more) => {
    expectOk(await tell(more));

    expect(env.marks.saved).toEqual([]);
  });

  it('приём вести — в очереди tasks', async () => {
    expectOk(await tell());

    expect(env.taskTurns.taken).toEqual(['tasks']);
  });
});
