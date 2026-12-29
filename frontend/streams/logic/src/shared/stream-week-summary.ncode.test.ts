import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import {
  StreamCompareScreenDef,
  type StreamWeekSummaryNotificationDef,
} from '@o-scl/ui';
import { CoreErrors, err } from 'dmg-core';
import type { NotificationPayloadOf } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { StreamWeekSummaryNotificationCode } from './stream-week-summary.ncode';

// Код итога недели ментору: событие — о ком и что, имена — чтением.

type Payload = NotificationPayloadOf<typeof StreamWeekSummaryNotificationDef>;

const STREAM = '00000000-0000-4000-8000-0000000b0001';
const id = (kind: string, n: number) =>
  `00000000-0000-4000-8000-${kind}${String(n).padStart(8, '0')}`;
const student = (n: number) => ({
  studentId: id('0001', n),
  userId: id('0002', n),
});
const done = { steps: 6, minutes: 45, days: 2, stepsBefore: 3 };
const about = {
  streamTitle: 'Основы JS',
  firstDay: '2026-12-21',
  lastDay: '2026-12-27',
  total: 4,
};
const payload: Payload = {
  studyDayId: id('0003', 1),
  streamId: STREAM,
  mentorId: id('0004', 1),
  ...about,
  studiedBefore: 2,
  absent: [{ ...student(1), lastStepDay: '2026-12-12' }],
  weak: [{ ...student(2), ...done }],
  others: [
    { ...student(3), ...done, place: { status: 'programDone' } },
    { ...student(4), ...done },
  ],
  paused: [student(5)],
};
/** Чтение людей: профиля четвёртого студента нет. */
const people = () =>
  new ReadStub().answer(
    GetUsersByIdsUcDef,
    usersFound(
      ...[1, 2, 3, 5].map((n) => ({
        uuid: id('0002', n),
        name: `Студент ${n}`,
        telegramId: n,
        createdAt: 0,
      })),
    ),
  );

const code = new StreamWeekSummaryNotificationCode();
const load = async (event: Payload = payload, read: ReadStub = people()) => {
  const loaded = await code.load(
    read.notificationContext({
      place: { locale: 'ru-RU', timeZone: 'Asia/Oral' },
      payload: event,
    }),
  );
  if (!loaded.ok) throw new Error('сводка собирается всегда');
  return loaded.value;
};

describe('streamWeekSummary — код', () => {
  test('имена вместо идентификаторов во всех разделах; имени нет — поля нет', async () => {
    expect(await load()).toEqual({
      ...about,
      studiedBefore: 2,
      absent: [{ name: 'Студент 1', lastStepDay: '2026-12-12' }],
      weak: [{ name: 'Студент 2', ...done }],
      others: [
        { name: 'Студент 3', ...done, place: { status: 'programDone' } },
        done,
      ],
      paused: [{ name: 'Студент 5' }],
    });
  });

  test('имена не прочитались, прошлой недели нет — сводка уходит без них', async () => {
    const { studiedBefore: _before, ...first } = payload;
    const data = await load(
      first,
      new ReadStub().answer(
        GetUsersByIdsUcDef,
        err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'user' })),
      ),
    );

    expect(data.weak).toEqual([done]);
    expect(data).not.toHaveProperty('studiedBefore');
  });

  test('ссылка — студенты этого потока', async () => {
    expect(code.links(await load(), payload)).toEqual([
      StreamCompareScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
