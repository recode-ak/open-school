import { describe, expect, test } from 'bun:test';
import { StudyHubScreenDef } from '@o-scl/ui';
import { ReadStub } from 'dmg-ui/testing';
import { DaySummaryNotificationCode } from './day-summary.ncode';

// Код сводки студенту: всё из события — досчитывать нечего, день уже закрыт.
// Названия программы — без служебного префикса, как на экранах учёбы.

const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };
const STREAM = '00000000-0000-4000-8000-0000000b0001';

const payload = {
  studyDayId: '00000000-0000-4000-8000-0000000d0001',
  streamId: STREAM,
  streamTitle: 'Основы JS',
  studentId: '00000000-0000-4000-8000-0000000e1001',
  userId: '00000000-0000-4000-8000-0000000a0003',
  day: '2026-12-29',
};
const work = {
  steps: 14,
  minutes: 100,
  lessons: { finished: ['Урок 3: Массивы'], started: ['Урок 4: Объекты'] },
  projects: { finished: ['Проект 1: Основы'], started: [] },
  lesson: 'Урок 4: Объекты',
};

const code = new DaySummaryNotificationCode();
const load = (extra: object) =>
  code.load(
    new ReadStub().notificationContext({
      place: PLACE,
      payload: { ...payload, ...extra },
    }),
  );

describe('daySummary — код', () => {
  test('день из события, названия — без «Урок 3:» и «Проект 1:»', async () => {
    const yesterday = { part: 'more' as const, steps: 4, minutes: 20 };

    expect(await load({ work, average: 9, yesterday })).toEqual({
      ok: true,
      value: {
        streamTitle: 'Основы JS',
        day: '2026-12-29',
        work: {
          steps: 14,
          minutes: 100,
          lessons: { finished: ['Массивы'], started: ['Объекты'] },
          projects: { finished: ['Основы'], started: [] },
          lesson: 'Объекты',
        },
        average: 9,
        yesterday,
      },
    });
  });

  test('только вчерашнее — ни работы, ни среднего в данных нет', async () => {
    const yesterday = { part: 'late' as const, steps: 4, minutes: 20 };

    expect(await load({ yesterday })).toEqual({
      ok: true,
      value: { streamTitle: 'Основы JS', day: '2026-12-29', yesterday },
    });
  });

  test('ссылка — учёба в этом потоке', () => {
    expect(
      code.links(
        { streamTitle: payload.streamTitle, day: payload.day },
        payload,
      ),
    ).toEqual([StudyHubScreenDef.at({ streamId: STREAM })]);
  });
});
