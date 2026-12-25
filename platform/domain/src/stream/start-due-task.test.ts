import { describe, expect, it } from 'bun:test';
import { TaskKind } from '@o-scl/domain/task/contract';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { StartDueTask } from './start-due-task';
import { STREAM_TASK_KINDS, StreamTaskRefs } from './stream-tasks.const';

// Задача «пора запустить поток»: ключ — поток, исполнитель — ментор потока;
// вид проходит словарь видов задач.

const STREAM = testUuid(1);
const MENTOR = testUuid(2);

describe('StartDueTask', () => {
  it('ключ — поток, refs — поток, исполнитель — ментор потока', () => {
    expect(StartDueTask.of({ streamId: STREAM }, MENTOR)).toEqual({
      key: STREAM,
      refs: { streamId: STREAM },
      executorIds: [MENTOR],
    });
  });

  it('лишнее во входе в refs не попадает; refs проходят схему вида', () => {
    const item = StartDueTask.of(
      { streamId: STREAM, extra: 'x' } as never,
      MENTOR,
    );

    expect(item.refs).toEqual({ streamId: STREAM });
    expect(v.safeParse(StreamTaskRefs.startDue, item.refs).success).toBe(true);
  });

  it('вид stream.startDue проходит TaskKind', () => {
    expect(STREAM_TASK_KINDS.startDue).toBe('stream.startDue');
    expect(v.safeParse(TaskKind, STREAM_TASK_KINDS.startDue).success).toBe(
      true,
    );
  });
});
