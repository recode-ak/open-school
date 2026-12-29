import {
  AbsentRowVo,
  type StudentPlace,
  StudiedRowVo,
  StudyDayEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCompareScreenDef } from '../view-stream-students/stream-compare.screen';
import {
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from './inactivity-data';
import { NOTICE_EXAMPLE_IDS } from './notice-example-ids';
import { SchoolDayField } from './school-day-data';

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
  total: 4,
  studiedYesterday: 3,
  studied: [],
  absent: [],
};

const EMPTY_DAY = {
  streamTitle: 'Основы JS',
  day: '2026-12-29',
  total: 4,
  studiedYesterday: 3,
  studied: [],
  absent: [],
};

const PROJECTS = 6;

/** Место примера: «проект 2/6, урок 4/8 «Объекты»». */
const at = (
  project: number,
  lesson: number,
  lessons: number,
  lessonTitle: string,
): StudentPlace => ({
  status: 'lesson',
  project,
  projects: PROJECTS,
  lesson,
  lessons,
  lessonTitle,
});

/** Занимавшийся в примере. */
const studied = (
  name: string,
  steps: number,
  minutes: number,
  place: StudentPlace,
  finished: { lessons?: number; projects?: number[] } = {},
) => ({
  name,
  steps,
  minutes,
  place,
  finishedLessons: finished.lessons ?? 0,
  finishedProjects: finished.projects ?? [],
});

/** Последний шаг вчера и раньше: день сводки примеров — 29 декабря. */
const YESTERDAY = { day: '2026-12-28', isYesterday: true };
const EARLIER = { day: '2026-12-26', isYesterday: false };

const TIMUR = {
  name: 'Тимур',
  place: at(1, 2, 5, 'Функции'),
  lastStep: YESTERDAY,
};
const OLEG = {
  name: 'Олег',
  place: at(3, 1, 7, 'Поле'),
  lastStep: EARLIER,
};

const LONG_LESSON =
  'Асинхронность: промисы, очередь микрозадач, async/await и обработка ошибок';

const WITHOUT_IDS = ['studentId', 'userId'] as const;

/**
 * Вечером ментор видит по своему потоку каждого: занимавшиеся — сколько
 * сделали и где они в программе, остальные — где остановились и когда был
 * последний шаг. Поток — одно сообщение; не занимался никто — оно тоже
 * приходит. На паузе и прошедшие программу в «Не занимались» не попадают.
 */
export const StreamDaySummaryNotificationDef = NotificationDef.define({
  name: 'streamDaySummary',
  label: 'Итог дня потока',
  description:
    'Вечером ментору по каждому идущему потоку — кто занимался, кто нет и где каждый в программе.',
  event: StudyDayEvents.streamSummaryDue,
  recipients: { from: 'payload', fields: ['mentorId'] },
  reads: [GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: StreamTitle,
    day: SchoolDayField('День сводки'),
    total: F.int(
      'Занимавшиеся сегодня и те, от кого занятий ждали: без студентов на паузе и прошедших программу',
    ),
    studiedYesterday: F.int(
      'Сколько из тех же студентов (total) занимались вчера',
    ),
    studied: v.pipe(
      v.array(
        v.object({
          name: StudentName,
          ...v.omit(StudiedRowVo, WITHOUT_IDS).entries,
        }),
      ),
      v.description('Кто занимался: больше шагов — выше'),
    ),
    absent: v.pipe(
      v.array(
        v.object({
          name: StudentName,
          ...v.omit(AbsentRowVo, WITHOUT_IDS).entries,
        }),
      ),
      v.description('Кто не занимался: последний шаг недавно — выше'),
    ),
  }),
  links: () => [StreamCompareScreenDef],
  examples: {
    default: {
      label: 'Занимались двое из четырёх',
      description: 'Один закончил урок, другой — в середине урока.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        studied: [
          studied('Айдар', 14, 100, at(2, 4, 8, 'Объекты'), { lessons: 1 }),
          studied('Марина', 6, 40, at(1, 3, 5, 'Функции')),
        ],
        absent: [TIMUR, OLEG],
      },
    },
    empty: {
      label: 'Никто не занимался',
      description:
        'Идущий поток без занятий за день: сообщение всё равно есть.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        absent: [
          TIMUR,
          OLEG,
          { name: 'Диана', place: at(1, 1, 5, 'Переменные') },
        ],
        total: 3,
      },
    },
    many: {
      label: 'Двенадцать студентов',
      description:
        'Закончены проекты и программа, есть время без шагов, есть не начинавшие.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        total: 12,
        studiedYesterday: 5,
        studied: [
          studied('Айгерим', 23, 145, at(3, 1, 7, 'Поле'), {
            lessons: 2,
            projects: [2],
          }),
          studied('Айдар', 14, 100, at(2, 4, 8, 'Объекты'), { lessons: 1 }),
          studied('Данияр', 11, 75, { status: 'programDone' }, { lessons: 1 }),
          studied('Марина', 6, 40, at(1, 3, 5, 'Функции')),
          studied('Санжар', 5, 35, at(2, 1, 8, 'Массивы')),
          studied('Ержан', 0, 25, at(1, 4, 5, 'Циклы')),
        ],
        absent: [
          TIMUR,
          {
            name: 'Диана',
            place: at(2, 6, 8, 'Сортировка'),
            lastStep: YESTERDAY,
          },
          OLEG,
          { name: 'Камила', place: at(4, 3, 6, 'Формы'), lastStep: EARLIER },
          {
            name: 'Арман',
            place: at(1, 2, 5, 'Условия'),
            lastStep: { day: '2026-12-19', isYesterday: false },
          },
          { name: 'Руслан', place: at(1, 1, 5, 'Переменные') },
        ],
      },
    },
    long: {
      label: 'Большой поток',
      description:
        'Не помещаются оба списка, названия и имена длинные: сообщение укладывается в предел (CH-01).',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EMPTY_DAY,
        streamTitle: LONG_STREAM_TITLE,
        total: 120,
        studied: Array.from({ length: 45 }, () =>
          studied(LONG_STUDENT_NAME, 100, 600, at(2, 4, 8, LONG_LESSON), {
            lessons: 3,
          }),
        ),
        absent: Array.from({ length: 75 }, () => ({
          ...OLEG,
          name: LONG_STUDENT_NAME,
        })),
      },
    },
  },
});
