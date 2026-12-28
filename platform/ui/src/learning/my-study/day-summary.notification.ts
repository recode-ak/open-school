import { StudyDayEvents } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  DayWorkField,
  YesterdayWorkField,
} from '../../streams/shared/day-work-data';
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
 * Вечером студент видит, что сделал за день: шаги, время, уроки и своё среднее.
 * Не занимался — сообщения нет. Сравнения с группой и упрёков в нём нет.
 */
export const DaySummaryNotificationDef = NotificationDef.define({
  name: 'daySummary',
  label: 'Итог дня',
  description:
    'Вечером студенту, который занимался, — что он сделал за день в потоке и сколько шагов у него обычно; потоков два — сообщения два.',
  event: StudyDayEvents.studentSummaryDue,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [],
  data: v.object({
    streamTitle: StreamTitle,
    day: SchoolDayField('День сводки'),
    work: v.optional(DayWorkField),
    average: v.optional(F.int('Своих шагов в среднем за день занятий')),
    yesterday: v.optional(YesterdayWorkField),
  }),
  links: () => [StudyHubScreenDef],
  examples: {
    default: example(
      'День с законченным уроком',
      'Закончен один урок, начат другой; своё среднее известно.',
      {
        work: {
          steps: 14,
          minutes: 100,
          lessons: { finished: ['Массивы'], started: ['Объекты'] },
          projects: NO_TITLES,
          lesson: 'Объекты',
        },
        average: 9,
      },
    ),
    noSteps: example(
      'Занятие без законченных шагов',
      'Среднего нет: рядом с нулём оно звучало бы упрёком.',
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
      'Закончен проект, вечером занимались ещё',
      'Несколько уроков за день, конец проекта и шаги после вчерашней сводки.',
      {
        work: {
          steps: 21,
          minutes: 125,
          lessons: { finished: ['Циклы', 'Сортировка'], started: ['Поле'] },
          projects: { finished: ['Основы JS'], started: ['Игра «Змейка»'] },
          lesson: 'Поле',
        },
        average: 12,
        yesterday: { part: 'more', steps: 4, minutes: 20 },
      },
    ),
    onlyYesterday: example(
      'Занимались только вчера вечером',
      'Сегодня занятий не было, вчера — после 22:00: сводка из одной строки.',
      { yesterday: { part: 'late', steps: 4, minutes: 20 } },
    ),
  },
});
