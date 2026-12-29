import { describe, expect, it } from 'bun:test';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';
import { testUuid } from 'dmg-core/testing';
import { TasksBack } from './tasks-back';
import {
  ANNA,
  DAY,
  item,
  MENTOR,
  NOW,
  oldTask,
  seenAs,
} from './tasks-move.test-kit';

const KIND = STREAM_TASK_KINDS.studentIdle;
const NEW = testUuid('новая');

describe('TasksBack', () => {
  it('дело ждёт и сейчас — та же запись; напоминание — из отметки', () => {
    const was = oldTask(KIND, 'x', { version: 3 });
    const now = seenAs(KIND, item('x', { since: NOW - 2 * DAY, expiresAt: 9 }));

    const rows = new TasksBack([was], [now], (taskId, personId) =>
      taskId === now.taskId && personId === MENTOR ? 7 : undefined,
    ).rows(NOW, () => NEW);

    expect(rows).toEqual([
      {
        ...was,
        createdAt: NOW - 2 * DAY,
        updatedAt: NOW,
        version: 4,
        expiresAt: 9,
        remindedAt: 7,
      },
    ]);
  });

  it('появилось после переноса — запись каждому, кроме отказавшихся', () => {
    const now = seenAs(KIND, item('y', { personIds: [MENTOR, ANNA] }), [ANNA]);

    const rows = new TasksBack([], [now], () => undefined).rows(NOW, () => NEW);

    expect(rows).toEqual([oldTask(KIND, 'y', { uuid: NEW, updatedAt: NOW })]);
  });

  it('больше не ждёт — закрыта, а закрытые прежде — как были', () => {
    const gone = oldTask(KIND, 'x');
    const past = oldTask(KIND, 'z', { status: 'closed', remindedAt: 5 });

    const rows = new TasksBack([gone, past], [], () => undefined).rows(
      NOW,
      () => NEW,
    );

    expect(rows).toEqual([
      {
        ...gone,
        ...{ status: 'closed', outcome: 'cancelled', closedAt: NOW },
        ...{ updatedAt: NOW, version: 1 },
      } as (typeof rows)[number],
      past,
    ]);
  });
});
