import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import {
  AbsentRowVo,
  StudentDaySummaryVo,
  StudiedRowVo,
} from './study-day.types';

/**
 * События учебного дня: вечером пора сказать студенту о его дне и ментору — о
 * дне потока. Посчитанное едет в событии: к доставке студент мог заниматься
 * дальше, а сводка говорит о дне до 22:00.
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
});
