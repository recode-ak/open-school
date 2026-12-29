import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import {
  StreamCompareScreenDef,
  type StreamDaySummaryNotificationDef,
} from '@o-scl/ui';
import { CoreErrors, err } from 'dmg-core';
import type { NotificationPayloadOf } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { StreamDaySummaryNotificationCode } from './stream-day-summary.ncode';

// Код сводки ментору: событие — о ком и что, имена — чтением.

const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };
const STREAM = '00000000-0000-4000-8000-0000000b0001';
const id = (kind: string, n: number) =>
  `00000000-0000-4000-8000-${kind}${String(n).padStart(8, '0')}`;

const placeAt = (lessonTitle: string) => ({
  status: 'lesson' as const,
  project: 2,
  projects: 6,
  lesson: 4,
  lessons: 8,
  lessonTitle,
});
const done = {
  steps: 6,
  minutes: 45,
  finishedLessons: 1,
  finishedProjects: [1],
};
const lastStep = { day: '2026-12-28', isYesterday: true };
const student = (n: number) => ({
  studentId: id('0001', n),
  userId: id('0002', n),
});
type Payload = NotificationPayloadOf<typeof StreamDaySummaryNotificationDef>;
const payloadOf = (
  rows: Partial<Pick<Payload, 'studied' | 'absent'>> = {},
): Payload => ({
  studyDayId: id('0003', 1),
  streamId: STREAM,
  streamTitle: 'Основы JS',
  mentorId: id('0004', 1),
  day: '2026-12-29',
  total: 60,
  studiedYesterday: 5,
  studied: [],
  absent: [],
  ...rows,
});
/** Чтение людей: профиль есть у 2-го и 4-го студента, у остальных — нет. */
const people = () =>
  new ReadStub().answer(
    GetUsersByIdsUcDef,
    usersFound(
      ...[2, 4].map((n) => ({
        uuid: id('0002', n),
        name: `Студент ${n}`,
        telegramId: n,
        createdAt: 0,
      })),
    ),
  );

const code = new StreamDaySummaryNotificationCode();
const load = async (
  payload: Payload = payloadOf(),
  read: ReadStub = people(),
) => {
  const loaded = await code.load(
    read.notificationContext({ place: PLACE, payload }),
  );
  if (!loaded.ok) throw new Error('сводка собирается всегда');
  return loaded.value;
};

describe('streamDaySummary — код', () => {
  test('имена вместо идентификаторов, названия без префикса; имени и места нет — полей нет', async () => {
    const payload = payloadOf({
      studied: [
        { ...student(2), ...done, place: placeAt('Урок 4: Объекты') },
        { ...student(3), ...done },
      ],
      absent: [
        { ...student(4), place: { status: 'programDone' }, lastStep },
        student(5),
      ],
    });

    expect(await load(payload)).toEqual({
      streamTitle: 'Основы JS',
      day: '2026-12-29',
      total: 60,
      studiedYesterday: 5,
      studied: [
        { name: 'Студент 2', ...done, place: placeAt('Объекты') },
        done,
      ],
      absent: [
        { name: 'Студент 4', place: { status: 'programDone' }, lastStep },
        {},
      ],
    });
  });

  test('имена не прочитались — сводка уходит без них', async () => {
    const data = await load(
      payloadOf({ studied: [{ ...student(2), ...done }] }),
      new ReadStub().answer(
        GetUsersByIdsUcDef,
        err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'user' })),
      ),
    );

    expect(data.studied).toEqual([done]);
  });

  test('ссылка — студенты этого потока', async () => {
    expect(code.links(await load(), payloadOf())).toEqual([
      StreamCompareScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
