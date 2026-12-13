import { describe, expect, test } from 'bun:test';
import { StudyHubScreenDef } from '@o-scl/ui';
import { ReadStub } from 'dmg-ui/testing';
import { SessionTimedOutNotificationCode } from './session-timed-out.ncode';

// Код уведомления студенту «Занятие закрыто»: итог, таймер и срок возврата — из
// payload события. `returnMinutes` — готовое `returnWindowMinutes` payload:
// правило срока возврата знает домен. Ссылка — хаб потока. Манифест (примеры,
// действие «Вернуть», получатель) держат тип и снимок состояния.

const STREAM = '00000000-0000-4000-8000-0000000b0001';
const STUDENT = '00000000-0000-4000-8000-0000000e1001';
const USER = '00000000-0000-4000-8000-0000000a0003';
const MINUTE = 60_000;
const ENDED_AT = Date.UTC(2026, 11, 5, 13, 40);

const payloadOf = (idleMinutes: number, windowMinutes: number) => ({
  studentId: STUDENT,
  userId: USER,
  streamId: STREAM,
  startedAt: ENDED_AT - 85 * MINUTE,
  endedAt: ENDED_AT,
  durationMinutes: 85,
  steps: 4,
  idleMinutes,
  returnableUntil: ENDED_AT + (idleMinutes + windowMinutes) * MINUTE,
  returnWindowMinutes: windowMinutes,
});

const code = new SessionTimedOutNotificationCode();

describe('sessionTimedOut — данные', () => {
  test('итог, таймер и окно возврата из payload: returnMinutes = returnWindowMinutes, а не idleMinutes', async () => {
    const empty = new ReadStub();
    const result = await code.load({
      payload: payloadOf(60, 180),
      read: empty.read,
      plugs: empty.plugs,
    });

    expect(result).toEqual({
      ok: true,
      value: {
        durationMinutes: 85,
        steps: 4,
        idleMinutes: 60,
        returnMinutes: 180,
      },
    });
  });
});

describe('sessionTimedOut — ссылка', () => {
  test('хаб учёбы потока из payload', () => {
    const payload = payloadOf(60, 180);

    expect(
      code.links(
        {
          durationMinutes: 85,
          steps: 4,
          idleMinutes: 60,
          returnMinutes: 180,
        },
        payload,
      ),
    ).toEqual([StudyHubScreenDef.at({ streamId: STREAM })]);
  });
});
