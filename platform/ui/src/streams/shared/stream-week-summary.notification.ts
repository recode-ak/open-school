import {
  type StudentPlace,
  StudyDayEvents,
  WeekAbsentRowVo,
  WeekPausedRowVo,
  WeekStudiedRowVo,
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

const EXAMPLE_WEEK = {
  streamTitle: 'JS Core — Поток 2',
  firstDay: '2026-12-21',
  lastDay: '2026-12-27',
  total: 6,
  studiedBefore: 5,
  absent: [],
  weak: [],
  others: [],
  paused: [],
};

/**
 * Событие примеров: из него код строит только переход к экрану (D-UI-183),
 * строки сообщения — в `data`.
 */
const EXAMPLE_PAYLOAD = {
  ...EXAMPLE_WEEK,
  studyDayId: NOTICE_EXAMPLE_IDS.review,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  mentorId: NOTICE_EXAMPLE_IDS.user,
};

/** Место примера: «проект 2/6, урок 1/8»; название урока ментору не пишем. */
const at = (
  project: number,
  lesson: number,
  lessons: number,
): StudentPlace => ({
  status: 'lesson',
  project,
  projects: 6,
  lesson,
  lessons,
  lessonTitle: 'Циклы',
});

/** Учившийся в примере: шаги, дни, шаги неделей раньше, место. */
const studied = (
  name: string,
  steps: number,
  days: number,
  stepsBefore: number,
  place: StudentPlace,
) => ({ name, steps, minutes: 40, days, stepsBefore, place });

const OLEG = { name: 'Олег', place: at(3, 1, 7), lastStepDay: '2026-12-12' };
const TIMUR = { name: 'Тимур', place: at(1, 2, 5), lastStepDay: '2026-12-19' };
const MARINA = studied('Марина', 3, 1, 14, at(1, 3, 5));
const AIDAR = studied('Айдар', 32, 4, 21, at(2, 1, 8));

const WITHOUT_IDS = ['studentId', 'userId'] as const;
const StudiedRows = v.array(
  v.object({
    name: StudentName,
    ...v.omit(WeekStudiedRowVo, WITHOUT_IDS).entries,
  }),
);

/**
 * В понедельник утром ментор видит по своему потоку каждого: сначала — кто за
 * прошедшую неделю не учился и кто слабо, потом остальные и кто на паузе.
 * Поток — одно сообщение; не учился никто — оно тоже приходит.
 */
export const StreamWeekSummaryNotificationDef = NotificationDef.define({
  name: 'streamWeekSummary',
  label: 'Итог недели потока',
  description:
    'В понедельник утром ментору по каждому идущему потоку — кто на прошедшей неделе не учился, кто слабо, как остальные и кто на паузе.',
  event: StudyDayEvents.streamWeekSummaryDue,
  recipients: { from: 'payload', fields: ['mentorId'] },
  reads: [GetUsersByIdsUcDef],
  data: v.object({
    streamTitle: StreamTitle,
    firstDay: SchoolDayField('Понедельник недели'),
    lastDay: SchoolDayField('Воскресенье недели'),
    total: F.int(
      'Учившиеся и те, от кого учёбы ждали: без не учившихся на паузе и прошедших программу',
    ),
    studiedBefore: v.optional(
      F.int(
        'Сколько из тех же студентов (total) учились неделей раньше; никого ещё не было — нет поля',
      ),
    ),
    absent: v.pipe(
      v.array(
        v.object({
          name: StudentName,
          ...v.omit(WeekAbsentRowVo, WITHOUT_IDS).entries,
        }),
      ),
      v.description('Кто не учился: последний шаг давно — выше'),
    ),
    weak: v.pipe(
      StudiedRows,
      v.description('Кто учился слабо: больше шагов — выше'),
    ),
    others: v.pipe(
      StudiedRows,
      v.description('Остальные учившиеся: больше шагов — выше'),
    ),
    paused: v.pipe(
      v.array(
        v.object({
          name: StudentName,
          ...v.omit(WeekPausedRowVo, WITHOUT_IDS).entries,
        }),
      ),
      v.description('Не учившиеся на паузе'),
    ),
  }),
  links: () => [StreamCompareScreenDef],
  examples: {
    default: {
      label: 'Учились четверо из шести',
      description: 'Двое не учились, один — слабо.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EXAMPLE_WEEK,
        absent: [OLEG, TIMUR],
        weak: [MARINA],
        others: [
          AIDAR,
          studied('Данияр', 24, 3, 26, at(2, 4, 8)),
          studied('Санжар', 18, 3, 11, at(2, 2, 8)),
        ],
      },
    },
    many: {
      label: 'Четырнадцать студентов',
      description:
        'Есть не начинавший, время без шагов, пройденная программа и двое на паузе.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EXAMPLE_WEEK,
        total: 12,
        studiedBefore: 9,
        absent: [{ name: 'Руслан', place: at(1, 1, 5) }, OLEG, TIMUR],
        weak: [
          studied('Камила', 9, 2, 20, at(4, 3, 6)),
          MARINA,
          studied('Ержан', 0, 2, 6, at(1, 4, 5)),
        ],
        others: [
          studied('Айгерим', 41, 5, 38, at(3, 1, 7)),
          AIDAR,
          studied('Данияр', 24, 3, 26, { status: 'programDone' }),
          studied('Мадина', 22, 4, 0, at(2, 3, 8)),
          studied('Санжар', 21, 3, 11, at(2, 2, 8)),
          studied('Алия', 20, 3, 19, at(2, 6, 8)),
        ],
        paused: [{ name: 'Диана' }, { name: 'Арман' }],
      },
    },
    long: {
      label: 'Большой поток',
      description:
        'Не помещаются остальные, названия и имена длинные: сообщение укладывается в предел (CH-01).',
      payload: EXAMPLE_PAYLOAD,
      data: {
        ...EXAMPLE_WEEK,
        streamTitle: LONG_STREAM_TITLE,
        total: 80,
        absent: Array.from({ length: 12 }, () => ({
          ...OLEG,
          name: LONG_STUDENT_NAME,
        })),
        weak: Array.from({ length: 8 }, () => ({
          ...MARINA,
          name: LONG_STUDENT_NAME,
        })),
        others: Array.from({ length: 60 }, () => ({
          ...AIDAR,
          name: LONG_STUDENT_NAME,
        })),
        paused: Array.from({ length: 3 }, () => ({ name: LONG_STUDENT_NAME })),
      },
    },
  },
});
