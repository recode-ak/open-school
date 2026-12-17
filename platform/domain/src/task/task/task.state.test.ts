import { describe, expect, test } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import * as v from 'valibot';
import { TaskAr, TaskArDef } from './task.ar';

/** `TaskArDef.state` — схема, которой читается файл задач. */
describe('TaskArDef.state', () => {
  test('вид не по форме «<модуль>.<имя>» — отказ', () => {
    const record = expectOk(
      TaskAr.create(
        {
          uuid: '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f10',
          kind: 'stream.groupJoinRequest',
          key: 'participant-1',
          refs: { participantId: 'participant-1' },
          executorId: '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
          announce: false,
        },
        Date.UTC(2026, 11, 8, 9),
      ),
    ).snapshot();
    expect(v.safeParse(TaskArDef.state, record).success).toBe(true);

    const noModule = { ...record, kind: 'groupJoinRequest' };

    expect(v.safeParse(TaskArDef.state, noModule).success).toBe(false);
  });
});
