import { describe, expect, test } from 'bun:test';
import { StudyHubScreenDef } from '@o-scl/ui';
import { ReadStub } from 'dmg-ui/testing';
import { WeekSummaryNotificationCode } from './week-summary.ncode';

// Код итога недели студенту: всё из события, названия — без служебного префикса.

const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };
const STREAM = '00000000-0000-4000-8000-0000000b0001';

const about = {
  streamTitle: 'Основы JS',
  firstDay: '2026-12-21',
  lastDay: '2026-12-27',
  projects: 6,
  steps: 32,
  minutes: 320,
  days: 4,
  finishedLessons: 4,
};
const lesson = (lessonTitle: string) => ({
  status: 'lesson' as const,
  project: 2,
  projects: 6,
  lesson: 1,
  lessons: 8,
  lessonTitle,
});
const payload = {
  studyDayId: '00000000-0000-4000-8000-0000000d0001',
  streamId: STREAM,
  studentId: '00000000-0000-4000-8000-0000000e1001',
  userId: '00000000-0000-4000-8000-0000000a0003',
  ...about,
  finishedProjects: [{ number: 1, title: 'Проект 1: Введение' }],
};

const code = new WeekSummaryNotificationCode();
const load = (extra: object = {}) =>
  code.load(
    new ReadStub().notificationContext({
      place: PLACE,
      payload: { ...payload, ...extra },
    }),
  );

describe('weekSummary — код', () => {
  test('неделя из события, названия — без «Проект 1:» и «Урок 1:»', async () => {
    expect(
      await load({ stepsBefore: 21, place: lesson('Урок 1: Циклы') }),
    ).toEqual({
      ok: true,
      value: {
        ...about,
        finishedProjects: [{ number: 1, title: 'Введение' }],
        stepsBefore: 21,
        place: lesson('Циклы'),
      },
    });
  });

  test('прошлой недели и места нет — полей нет', async () => {
    const loaded = await load();

    expect(loaded.ok && loaded.value).toEqual({
      ...about,
      finishedProjects: [{ number: 1, title: 'Введение' }],
    });
  });

  test('ссылка — учёба в этом потоке', () => {
    expect(
      code.links(
        { ...about, finishedProjects: payload.finishedProjects },
        payload,
      ),
    ).toEqual([StudyHubScreenDef.at({ streamId: STREAM })]);
  });
});
