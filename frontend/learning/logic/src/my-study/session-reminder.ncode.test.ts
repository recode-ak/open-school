import { describe, expect, test } from 'bun:test';
import { StudyHubScreenDef } from '@o-scl/ui';
import { ReadStub } from 'dmg-ui/testing';
import { SessionReminderNotificationCode } from './session-reminder.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления студенту «Занятие скоро закроется»: минуты до закрытия — из
// payload события (на момент прогона Job). Ссылка — хаб учёбы потока из
// payload. Кнопки «Продолжаю» и «Завершить занятие», примеры и получатель —
// манифест (`actions`, `examples`, `recipients`): его держат тип и снимок
// состояния.

const STREAM = '00000000-0000-4000-8000-0000000b0001';
const STUDENT = '00000000-0000-4000-8000-0000000e1001';
const USER = '00000000-0000-4000-8000-0000000a0003';

const payloadOf = (minutesLeft: number) => ({
  studentId: STUDENT,
  userId: USER,
  streamId: STREAM,
  minutesLeft,
});

const code = new SessionReminderNotificationCode();

describe('sessionReminder — данные', () => {
  test('данные — minutesLeft из payload', async () => {
    const result = await code.load(
      new ReadStub().notificationContext({
        place: PLACE,
        payload: payloadOf(10),
      }),
    );

    expect(result).toEqual({ ok: true, value: { minutesLeft: 10 } });
  });
});

describe('sessionReminder — ссылка', () => {
  test('хаб учёбы потока из payload', () => {
    expect(code.links({ minutesLeft: 20 }, payloadOf(20))).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
