import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';
import { DayReportVo } from '../study-day/study-day.state';

/**
 * Entity записи о дне студента в цели учебного проекта: одна на студента,
 * цель и день, `uuid` — id записи в polis. Цель названа, когда запись начата:
 * вернувшемуся заводят новую, а повтор должен прийти в прежнюю. Слов здесь
 * нет: их считают заново.
 */
export const StudentReportState = v.object({
  ...BaseEntityFields,
  studentId: F.uuid('записи студента'),
  streamId: F.uuid('потока'),
  projectId: F.uuid('учебного проекта'),
  goalId: F.uuid('цели проекта в polis'),
  day: F.string('День школы — ГГГГ-ММ-ДД'),
  report: v.pipe(DayReportVo, v.description('Что с записью в polis')),
});

export type StudentReportState = v.InferOutput<typeof StudentReportState>;
