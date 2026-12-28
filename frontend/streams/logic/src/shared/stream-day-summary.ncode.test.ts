import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { StreamCompareScreenDef } from '@o-scl/ui';
import { CoreErrors, err } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { StreamDaySummaryNotificationCode } from './stream-day-summary.ncode';

// Код сводки ментору: событие — о ком и что, имена — чтением, предел строк —
// общий на сегодняшних и вчерашних.

const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };
const STREAM = '00000000-0000-4000-8000-0000000b0001';
const id = (kind: string, n: number) =>
  `00000000-0000-4000-8000-${kind}${String(n).padStart(8, '0')}`;

const work = {
  steps: 6,
  minutes: 45,
  lessons: { finished: [], started: [] },
  projects: { finished: [], started: [] },
  lesson: 'Урок 2: Функции',
};
const cleanWork = { ...work, lesson: 'Функции' };
const late = { part: 'late' as const, steps: 4, minutes: 20 };
const student = (n: number, extra: object) => ({
  studentId: id('0001', n),
  userId: id('0002', n),
  ...extra,
});
const payloadOf = (students: ReturnType<typeof student>[]) => ({
  studyDayId: id('0003', 1),
  streamId: STREAM,
  streamTitle: 'Основы JS',
  mentorId: id('0004', 1),
  day: '2026-12-29',
  total: 60,
  students,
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
  students: ReturnType<typeof student>[],
  read: ReadStub = people(),
) => {
  const loaded = await code.load(
    read.notificationContext({ place: PLACE, payload: payloadOf(students) }),
  );
  if (!loaded.ok) throw new Error('сводка собирается всегда');
  return loaded.value;
};

describe('streamDaySummary — код', () => {
  test('сегодняшние и вчерашние — разными списками; имени нет — поля нет', async () => {
    expect(
      await load([
        student(2, { work, yesterday: late }),
        student(3, { work }),
        student(4, { yesterday: late }),
      ]),
    ).toEqual({
      streamTitle: 'Основы JS',
      day: '2026-12-29',
      total: 60,
      studied: 2,
      today: [{ name: 'Студент 2', work: cleanWork }, { work: cleanWork }],
      todayRest: 0,
      yesterday: [
        { name: 'Студент 2', yesterday: late },
        { name: 'Студент 4', yesterday: late },
      ],
      yesterdayRest: 0,
    });
  });

  test('не занимался никто — пустые списки, людей не спрашивает', async () => {
    expect(await load([], new ReadStub())).toMatchObject({
      studied: 0,
      today: [],
      yesterday: [],
    });
  });

  test('имена не прочитались — сводка уходит без них', async () => {
    const data = await load(
      [student(2, { work })],
      new ReadStub().answer(
        GetUsersByIdsUcDef,
        err(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'user' })),
      ),
    );

    expect(data.today).toEqual([{ work: cleanWork }]);
  });

  test('строк не больше 30 на оба списка: сначала сегодняшние, остаток — числом', async () => {
    const many = (count: number, from: number, extra: object) =>
      Array.from({ length: count }, (_, i) => student(from + i, extra));

    const mixed = await load([
      ...many(28, 100, { work }),
      ...many(5, 200, { yesterday: late }),
    ]);
    expect([mixed.today.length, mixed.todayRest]).toEqual([28, 0]);
    expect([mixed.yesterday.length, mixed.yesterdayRest]).toEqual([2, 3]);

    const crowded = await load(many(31, 100, { work }));
    expect(crowded.studied).toBe(31);
    expect([crowded.today.length, crowded.todayRest]).toEqual([30, 1]);
  });

  test('ссылка — студенты этого потока', async () => {
    expect(code.links(await load([]), payloadOf([]))).toEqual([
      StreamCompareScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
