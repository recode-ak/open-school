import { describe, expect, it } from 'bun:test';
import { TaskKind } from '@o-scl/domain/task/contract';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { OutcomeDueTask } from './outcome-due-task';
import { STREAM_TASK_KINDS, StreamTaskRefs } from './stream-tasks.const';

// Т3 Ф6 Д-3: задача «Пора поставить итог» — ключ запись студента, исполнитель —
// ментор потока; вид проходит словарь видов задач.

const refs = {
  studentId: testUuid(1),
  userId: testUuid(2),
  streamId: testUuid(3),
};
const MENTOR = testUuid(4);

describe('OutcomeDueTask', () => {
  it('ключ — запись студента, refs — три поля, исполнитель — ментор потока', () => {
    expect(OutcomeDueTask.of(refs, MENTOR)).toEqual({
      key: refs.studentId,
      refs,
      executorIds: [MENTOR],
    });
  });

  it('лишнее во входе в refs не попадает; refs проходят схему вида', () => {
    const item = OutcomeDueTask.of({ ...refs, extra: 'x' } as never, MENTOR);

    expect(item.refs).toEqual(refs);
    expect(v.safeParse(StreamTaskRefs.outcomeDue, item.refs).success).toBe(
      true,
    );
  });

  it('вид stream.outcomeDue проходит TaskKind', () => {
    expect(STREAM_TASK_KINDS.outcomeDue).toBe('stream.outcomeDue');
    expect(v.safeParse(TaskKind, STREAM_TASK_KINDS.outcomeDue).success).toBe(
      true,
    );
  });
});
