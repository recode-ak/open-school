import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { StudentDayVo } from './study-day.types';

/**
 * События учебного дня: вечером пора сказать студенту о его дне и ментору — о
 * дне потока. Посчитанное едет в событии: к доставке студент мог заниматься
 * дальше, а сводка говорит о дне до 22:00.
 */
export const StudyDayEvents = EventDef.define('stream.study-day', {
  studentSummaryDue: {
    label: 'Пора прислать студенту итог дня',
    description:
      'Студент занимался сегодня до 22:00 по школе или вчера после них: что сделал за день.',
    payload: v.object({
      studyDayId: F.uuid('учебного дня'),
      streamId: F.uuid('потока'),
      streamTitle: F.string('Название потока'),
      day: F.string('День школы — ГГГГ-ММ-ДД'),
      ...StudentDayVo.entries,
      average: v.optional(
        F.int('Своих шагов в среднем за день занятий последних 4 недель'),
      ),
    }),
  },
  streamSummaryDue: {
    label: 'Пора прислать ментору итог дня потока',
    description:
      'Кто из студентов идущего потока занимался и чем; не занимался никто — событие тоже есть, список пуст.',
    payload: v.object({
      studyDayId: F.uuid('учебного дня'),
      streamId: F.uuid('потока'),
      streamTitle: F.string('Название потока'),
      mentorId: F.uuid('ментора потока'),
      day: F.string('День школы — ГГГГ-ММ-ДД'),
      total: F.int('Студентов учится в потоке'),
      students: v.pipe(
        v.array(StudentDayVo),
        v.description(
          'Занимавшиеся: больше шагов — выше; следом — только вчерашний остаток',
        ),
      ),
    }),
  },
});
