import {
  StudentWeekSummaryVo,
  StudyDayEvents,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamTitle } from '../../streams/shared/inactivity-data';
import { SchoolDayField } from '../../streams/shared/school-day-data';
import { StudyHubScreenDef } from './study-hub.screen';

/** Поля payload, общие для примеров: по ним строится переход к экрану (D-UI-183). */
const EXAMPLE_IDS = {
  studyDayId: '00000000-0000-4000-8000-0000000e0221',
  streamId: '00000000-0000-4000-8000-0000000e0222',
  studentId: '00000000-0000-4000-8000-0000000e0223',
  userId: '00000000-0000-4000-8000-0000000e0224',
};
const EXAMPLE_WEEK = {
  streamTitle: 'JS Core — Поток 2',
  firstDay: '2026-12-21',
  lastDay: '2026-12-27',
  projects: 6,
};

/** Пример недели: событие и сообщение несут одно и то же. */
const example = <const T extends object>(
  label: string,
  description: string,
  data: T,
) => ({
  label,
  description,
  payload: { ...EXAMPLE_IDS, ...EXAMPLE_WEEK, ...data },
  data: { ...EXAMPLE_WEEK, ...data },
});

/**
 * В понедельник утром студент видит, что сделал за прошедшую неделю и где он
 * теперь. Не учился — сообщения нет: о простое бот пишет отдельно. Сравнения с
 * группой и упрёков в нём нет.
 */
export const WeekSummaryNotificationDef = NotificationDef.define({
  name: 'weekSummary',
  label: 'Итог недели',
  description:
    'В понедельник утром студенту, который на прошедшей неделе учился, — что он закончил, сколько шагов, учебных дней и времени и где он теперь; потоков два — сообщения два.',
  event: StudyDayEvents.studentWeekSummaryDue,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [],
  data: v.object({
    streamTitle: StreamTitle,
    firstDay: SchoolDayField('Понедельник недели'),
    lastDay: SchoolDayField('Воскресенье недели'),
    projects: F.int('Учебных проектов в программе потока'),
    ...v.omit(StudentWeekSummaryVo, ['studentId', 'userId']).entries,
  }),
  links: () => [StudyHubScreenDef],
  examples: {
    default: example(
      'Обычная неделя',
      'Закончены проект и уроки; известны шаги прошлой недели.',
      {
        steps: 32,
        minutes: 320,
        days: 4,
        stepsBefore: 21,
        finishedLessons: 4,
        finishedProjects: [{ number: 1, title: 'Введение' }],
        place: {
          status: 'lesson',
          project: 2,
          projects: 6,
          lesson: 1,
          lessons: 8,
          lessonTitle: 'Циклы',
        },
      },
    ),
    programDone: example(
      'Программа пройдена',
      'Закончен последний проект: дальше уроков нет.',
      {
        steps: 9,
        minutes: 95,
        days: 2,
        stepsBefore: 17,
        finishedLessons: 1,
        finishedProjects: [{ number: 6, title: 'Игра «Змейка»' }],
        place: { status: 'programDone' },
      },
    ),
  },
});
