import { describe, expect, test } from 'bun:test';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
} from '../streams-world.test-kit';
import { StudentActionCancelledNotificationCode } from './student-action-cancelled.ncode';

// Данные — из события: как у действия с потоком. Слова — вид и примеры.

describe('studentActionCancelled — данные', () => {
  test('действие, название и причина — из события, без чтений', async () => {
    const stub = new ReadStub();
    const shown = {
      action: 'enroll' as const,
      streamTitle: 'Fullstack JS',
      reason: 'Набор закрыт',
    };
    const payload = {
      ...shown,
      streamId: streamId(1),
      studentId: CANDIDATE_RECORD,
      by: CANDIDATE_USER,
    };
    const place = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

    const data = await new StudentActionCancelledNotificationCode().load(
      stub.notificationContext({ place, payload }),
    );

    expect(data).toStrictEqual(ok(shown));
    expect(stub.calls).toEqual([]);
  });
});
