import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import {
  AbsentRowVo,
  StudentDaySummaryVo,
  StudiedRowVo,
} from './study-day.types';
import {
  StudentWeekSummaryVo,
  WeekAbsentRowVo,
  WeekPausedRowVo,
  WeekStudiedRowVo,
} from './study-week.types';

/** О каком потоке и какой неделе событие. */
const WEEK_ENTRIES = {
  studyDayId: F.uuid('учебного дня, в который ушла сводка'),
  streamId: F.uuid('потока'),
  streamTitle: F.string('Название потока'),
  firstDay: F.string('Понедельник недели — ГГГГ-ММ-ДД'),
  lastDay: F.string('Воскресенье недели — ГГГГ-ММ-ДД'),
};

/**
 * События учебного дня: вечером пора сказать студенту о его дне и ментору — о
 * дне потока, в понедельник утром — о прошедшей неделе. Посчитанное едет в
 * событии: к доставке студент мог заниматься дальше, а сводка говорит о дне до
 * 22:00 и о неделе по воскресенье.
 */
export const StudyDayEvents = EventDef.define('stream.study-day', {
  studentSummaryDue: {
    label: 'Пора прислать студенту итог дня',
    description:
      'Студент занимался сегодня до 22:00 по школе: что сделал за день, сколько вчера и сколько обычно.',
    payload: v.object({
      studyDayId: F.uuid('учебного дня'),
      streamId: F.uuid('потока'),
      streamTitle: F.string('Название потока'),
      day: F.string('День школы — ГГГГ-ММ-ДД'),
      ...StudentDaySummaryVo.entries,
    }),
  },
  streamSummaryDue: {
    label: 'Пора прислать ментору итог дня потока',
    description:
      'Кто из студентов идущего потока занимался, а кто нет, и где каждый в программе; не занимался никто — событие тоже есть, заниматься некому (total — 0) — нет.',
    payload: v.object({
      studyDayId: F.uuid('учебного дня'),
      streamId: F.uuid('потока'),
      streamTitle: F.string('Название потока'),
      mentorId: F.uuid('ментора потока'),
      day: F.string('День школы — ГГГГ-ММ-ДД'),
      total: F.int(
        'Занимавшиеся сегодня и те, от кого занятий ждали: без студентов на паузе и прошедших программу',
      ),
      studiedYesterday: F.int(
        'Сколько из тех же студентов (total) занимались вчера',
      ),
      studied: v.pipe(
        v.array(StudiedRowVo),
        v.description('Занимавшиеся: больше шагов — выше'),
      ),
      absent: v.pipe(
        v.array(AbsentRowVo),
        v.description(
          'Не занимавшиеся: последний шаг недавно — выше; на паузе и прошедших программу здесь нет',
        ),
      ),
    }),
  },
  studentWeekSummaryDue: {
    label: 'Пора прислать студенту итог недели',
    description:
      'Студент на прошедшей неделе учился: что закончил, сколько шагов, учебных дней и времени и где он теперь.',
    payload: v.object({
      ...WEEK_ENTRIES,
      projects: F.int('Учебных проектов в программе потока'),
      ...StudentWeekSummaryVo.entries,
    }),
  },
  streamWeekSummaryDue: {
    label: 'Пора прислать ментору итог недели потока',
    description:
      'Кто из студентов идущего потока на прошедшей неделе не учился, учился слабо и как остальные; учиться было некому (total — 0) — события нет.',
    payload: v.object({
      ...WEEK_ENTRIES,
      mentorId: F.uuid('ментора потока'),
      total: F.int(
        'Учившиеся и те, от кого учёбы ждали: без не учившихся на паузе и прошедших программу',
      ),
      studiedBefore: v.optional(
        F.int(
          'Сколько из тех же студентов (total) учились неделей раньше; никого ещё не было — нет поля',
        ),
      ),
      absent: v.pipe(
        v.array(WeekAbsentRowVo),
        v.description('Не учившиеся: последний шаг давно — выше'),
      ),
      weak: v.pipe(
        v.array(WeekStudiedRowVo),
        v.description(
          'Учившиеся слабо — один день или меньше половины обычного по группе: больше шагов — выше',
        ),
      ),
      others: v.pipe(
        v.array(WeekStudiedRowVo),
        v.description('Остальные учившиеся: больше шагов — выше'),
      ),
      paused: v.pipe(
        v.array(WeekPausedRowVo),
        v.description('Не учившиеся на паузе'),
      ),
    }),
  },
});
