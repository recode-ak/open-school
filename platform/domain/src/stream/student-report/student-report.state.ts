import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';
import { DayReportVo } from '../study-day/study-day.state';

/**
 * Entity записи о дне или неделе студента в одной из его целей polis: одна на
 * студента, цель, день и род, `uuid` — id записи в polis. Цель названа, когда запись начата:
 * вернувшемуся заводят новую, а повтор должен прийти в прежнюю. Слов здесь
 * нет: их считают заново.
 *
 * `kind` — строка, а не перечень: файл мог записать более новая версия, и
 * незнакомый род не должен ронять чтение остальных. Знакомые —
 * `StudentReportKind`.
 */
export const StudentReportState = v.object({
  ...BaseEntityFields,
  studentId: F.uuid('записи студента'),
  streamId: F.uuid('потока'),
  kind: v.optional(
    F.string(
      'Куда запись: projectDay — день в цель учебного проекта, studentDay — день в цель студента, projectWeek и studentWeek — туда же неделя; нет — день в цель проекта, начатый v0.40.0 или раньше',
    ),
  ),
  projectId: v.optional(
    F.uuid('учебного проекта — только у записи в цели проекта'),
  ),
  goalId: F.uuid('цели в polis'),
  day: F.string('День школы — ГГГГ-ММ-ДД; у недели — её последний день'),
  report: v.pipe(DayReportVo, v.description('Что с записью в polis')),
});

export type StudentReportState = v.InferOutput<typeof StudentReportState>;
