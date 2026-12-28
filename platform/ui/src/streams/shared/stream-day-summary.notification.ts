import { StudyDayEvents } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCompareScreenDef } from '../view-stream-students/stream-compare.screen';
import {
  type DayWork,
  DayWorkField,
  YesterdayWorkField,
} from './day-work-data';
import {
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from './inactivity-data';
import { NOTICE_EXAMPLE_IDS } from './notice-example-ids';
import { SchoolDayField } from './school-day-data';

/** Сколько строк о студентах в одной сводке: больше не уместит сообщение (CH-01). */
export const DAY_SUMMARY_ROWS = 30;

/**
 * Событие примеров: из него код строит только переход к экрану (D-UI-183),
 * строки сообщения — в `data`.
 */
const EXAMPLE_PAYLOAD = {
  studyDayId: NOTICE_EXAMPLE_IDS.review,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  streamTitle: 'Основы JS',
  mentorId: NOTICE_EXAMPLE_IDS.user,
  day: '2026-12-29',
  total: 10,
  students: [],
};

const EMPTY_DAY = {
  streamTitle: 'Основы JS',
  day: '2026-12-29',
  total: 10,
  studied: 0,
  today: [],
  todayRest: 0,
  yesterday: [],
  yesterdayRest: 0,
};

/** Работа примера: сколько сделано, где остановились и что закончено. */
const work = (
  steps: number,
  minutes: number,
  lesson: string,
  finished: { lessons?: string[]; projects?: string[] } = {},
): DayWork => ({
  steps,
  minutes,
  lessons: { finished: finished.lessons ?? [], started: [] },
  projects: { finished: finished.projects ?? [], started: [] },
  lesson,
});

const LONG_LESSON =
  'Асинхронность: промисы, очередь микрозадач, async/await и обработка ошибок';

/**
 * Вечером ментор видит по своему потоку, кто занимался и чем. Поток — одно
 * сообщение; не занимался никто — оно тоже приходит (решение 2 рамки «Итог
 * дня»). Кто не занимался, поимённо не названо: оценок в сводке нет.
 */
export const StreamDaySummaryNotificationDef = NotificationDef.define({
  name: 'streamDaySummary',
  label: 'Итог дня потока',
  description:
    'Вечером ментору по каждому идущему потоку — кто занимался и что сделал; никто — так и сказано.',
  event: StudyDayEvents.streamSummaryDue,
  recipients: { from: 'payload', fields: ['mentorId'] },
  reads: [GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: StreamTitle,
    day: SchoolDayField('День сводки'),
    total: F.int('Студентов учится в потоке'),
    studied: F.int('Из них занимались сегодня'),
    today: v.pipe(
      v.array(v.object({ name: StudentName, work: DayWorkField })),
      v.description('Кто занимался сегодня: больше шагов — выше'),
    ),
    todayRest: F.int('Сколько занимавшихся сегодня не поместилось'),
    yesterday: v.pipe(
      v.array(v.object({ name: StudentName, yesterday: YesterdayWorkField })),
      v.description('Чьё вчерашнее не вошло в прошлую сводку'),
    ),
    yesterdayRest: F.int('Сколько строк о вчерашнем не поместилось'),
  }),
  links: () => [StreamCompareScreenDef],
  examples: {
    default: {
      label: 'Занимались трое',
      description:
        'Один закончил урок, другой — в середине урока, третий занимался без законченных шагов.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        studied: 3,
        today: [
          {
            name: 'Айдар',
            work: work(14, 100, 'Объекты', { lessons: ['Массивы'] }),
          },
          { name: 'Марина', work: work(6, 45, 'Функции') },
          { name: 'Тимур', work: work(0, 40, 'Циклы') },
        ],
      },
    },
    empty: {
      label: 'Никто не занимался',
      description:
        'Идущий поток без занятий за день: сообщение всё равно есть.',
      payload: EXAMPLE_PAYLOAD,
      data: EMPTY_DAY,
    },
    late: {
      label: 'Есть вчерашнее после 22:00',
      description:
        'Закончен проект и несколько уроков; двое занимались вчера после прошлой сводки.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        studied: 2,
        today: [
          {
            name: 'Айдар',
            work: work(21, 125, 'Поле', {
              lessons: ['Циклы'],
              projects: ['Основы JS'],
            }),
          },
          {
            name: 'Марина',
            work: work(9, 60, 'Объекты', { lessons: ['Циклы', 'Массивы'] }),
          },
        ],
        yesterday: [
          { name: 'Айдар', yesterday: { part: 'more', steps: 4, minutes: 20 } },
          { name: 'Тимур', yesterday: { part: 'late', steps: 0, minutes: 25 } },
        ],
      },
    },
    long: {
      label: 'Большой поток',
      description:
        'Строк больше предела, названия и имена длинные: сообщение укладывается в лимит (CH-01).',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        streamTitle: LONG_STREAM_TITLE,
        total: 120,
        studied: 45,
        today: Array.from({ length: DAY_SUMMARY_ROWS }, () => ({
          name: LONG_STUDENT_NAME,
          work: work(100, 600, LONG_LESSON, { lessons: [LONG_LESSON] }),
        })),
        todayRest: 45 - DAY_SUMMARY_ROWS,
        yesterdayRest: 12,
      },
    },
  },
});
