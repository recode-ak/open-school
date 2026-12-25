import { describe, expect, it } from 'bun:test';
import { TaskKind } from '@o-scl/domain/task/contract';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { ReturnRequestTask } from './return-request-task';
import { STREAM_TASK_KINDS, StreamTaskRefs } from './stream-tasks.const';

// Задача «просится обратно»: ключ — запись ушедшего (повторная просьба после
// отказа — та же запись, задача закрыта отказом и открывается снова),
// исполнитель — ментор потока; вид проходит словарь видов задач.

const STUDENT = testUuid(1);
const USER = testUuid(2);
const STREAM = testUuid(3);
const MENTOR = testUuid(4);

describe('ReturnRequestTask', () => {
  it('ключ — запись, refs — запись, человек и поток, исполнитель — ментор потока', () => {
    const refs = { studentId: STUDENT, userId: USER, streamId: STREAM };

    expect(ReturnRequestTask.of(refs, MENTOR)).toEqual({
      key: STUDENT,
      refs,
      executorIds: [MENTOR],
    });
  });

  it('refs проходят схему вида; вид stream.returnRequest проходит TaskKind', () => {
    const item = ReturnRequestTask.of(
      { studentId: STUDENT, userId: USER, streamId: STREAM },
      MENTOR,
    );

    expect(v.safeParse(StreamTaskRefs.returnRequest, item.refs).success).toBe(
      true,
    );
    expect(STREAM_TASK_KINDS.returnRequest).toBe('stream.returnRequest');
    expect(v.safeParse(TaskKind, STREAM_TASK_KINDS.returnRequest).success).toBe(
      true,
    );
  });
});
