import { StudyDayEvents, StudyWorkVo } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamTitle } from '../../streams/shared/inactivity-data';
import { SchoolDayField } from '../../streams/shared/school-day-data';
import { StudyHubScreenDef } from './study-hub.screen';

/** Поля payload, общие для примеров: по ним строится переход к экрану (D-UI-183). */
const EXAMPLE_PLACE = {
  studyDayId: '00000000-0000-4000-8000-0000000e0211',
  streamId: '00000000-0000-4000-8000-0000000e0212',
  studentId: '00000000-0000-4000-8000-0000000e0213',
  userId: '00000000-0000-4000-8000-0000000e0214',
  streamTitle: 'Основы JS',
  day: '2026-12-29',
};

/** Пример дня: событие и сообщение несут одно и то же. */
const example = <const T extends object>(
  label: string,
  description: string,
  data: T,
) => ({
  label,
  description,
  payload: { ...EXAMPLE_PLACE, ...data },
  data: {
    streamTitle: EXAMPLE_PLACE.streamTitle,
    day: EXAMPLE_PLACE.day,
    ...data,
  },
});

const NO_TITLES = { finished: [], started: [] };

/**
 * Вечером студент видит, что сделал за день: шаги, время, уроки, сколько было
 * вчера и сколько обычно. Не занимался — сообщения нет. Сравнения с группой и
 * упрёков в нём нет.
 */
export const DaySummaryNotificationDef = NotificationDef.define({
  name: 'daySummary',
  label: 'Итог дня',
  description:
    'Вечером студенту, который занимался, — что он сделал за день в потоке, сколько шагов было вчера и сколько обычно; потоков два — сообщения два.',
  event: StudyDayEvents.studentSummaryDue,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [],
  data: v.object({
    streamTitle: StreamTitle,
    day: SchoolDayField('День сводки'),
    work: StudyWorkVo,
    yesterday: v.optional(F.int('Своих шагов за весь вчерашний день')),
    average: v.optional(F.int('Своих шагов в среднем за учебный день')),
  }),
  links: () => [StudyHubScreenDef],
  examples: {
    default: example(
      'Обычный день',
      'Начаты проект и урок; известны вчерашние шаги и своё среднее.',
      {
        work: {
          steps: 1,
          minutes: 40,
          lessons: { finished: [], started: ['Циклы'] },
          projects: { finished: [], started: ['Циклы и функции'] },
          lesson: 'Циклы',
        },
        yesterday: 3,
        average: 4,
      },
    ),
    noSteps: example(
      'Время есть, шагов нет',
      'Счёта шагов нет: ноль рядом со средним звучал бы упрёком.',
      {
        work: {
          steps: 0,
          minutes: 40,
          lessons: NO_TITLES,
          projects: NO_TITLES,
          lesson: 'Функции',
        },
      },
    ),
    project: example(
      'Закончен проект',
      'Несколько уроков за день, конец проекта и начало следующего.',
      {
        work: {
          steps: 21,
          minutes: 125,
          lessons: { finished: ['Циклы', 'Сортировка'], started: ['Поле'] },
          projects: { finished: ['Основы JS'], started: ['Игра «Змейка»'] },
          lesson: 'Поле',
        },
        yesterday: 9,
        average: 12,
      },
    ),
  },
});
