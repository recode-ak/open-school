import { describe, expect, test } from 'bun:test';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { CANDIDATE_USER, streamId } from '../streams-world.test-kit';
import { StreamActionCancelledNotificationCode } from './stream-action-cancelled.ncode';

// Данные — из события: потока из неудавшегося создания уже нет, читать нечего. Слова — вид и примеры.

describe('streamActionCancelled — данные', () => {
  test('действие, название и причина — из события, без чтений', async () => {
    const stub = new ReadStub();
    const shown = {
      action: 'create' as const,
      streamTitle: 'Fullstack JS',
      reason: 'Набор закрыт',
    };
    const payload = {
      ...shown,
      streamId: streamId(1),
      by: CANDIDATE_USER,
    };
    const place = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

    const data = await new StreamActionCancelledNotificationCode().load(
      stub.notificationContext({ place, payload }),
    );

    expect(data).toStrictEqual(ok(shown));
    expect(stub.calls).toEqual([]);
  });
});
