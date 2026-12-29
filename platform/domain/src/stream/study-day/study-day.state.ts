import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Запись школы о дне в polis: `pending` — начата и не подтверждена, `sent` —
 * лежит, `skipped` — polis не примет, `erasing` — просьба стереть, оставленная
 * `v0.39.0` (D-DEBT-61), `erased` — стёрта. Слов здесь нет: их считают заново.
 */
export const DAY_REPORT_STATUSES = [
  'pending',
  'sent',
  'skipped',
  'erasing',
  'erased',
] as const;

/** Отметка о записи в polis: у дня и недели потока, у записи о студенте. */
export const DayReportVo = v.object({
  status: F.picklist(DAY_REPORT_STATUSES, 'что с записью дня в polis'),
  askedBy: v.optional(F.uuid('просившего стереть')),
});

/**
 * Entity учебного дня потока: одна запись на поток и день, в ней — только то,
 * что школа об этом дне уже сделала. Шагов, минут и текстов здесь нет: их
 * заново считает `StudyDayDqs`, и копия разошлась бы с записями студентов.
 */
export const StudyDayState = v.object({
  ...BaseEntityFields,
  streamId: F.uuid('потока'),
  day: F.string('День школы — ГГГГ-ММ-ДД'),
  summarySentAt: v.optional(F.timestamp('отправки вечерней сводки')),
  weekSummarySentAt: v.optional(
    F.timestamp('отправки сводки прошедшей недели: только у понедельника'),
  ),
  report: v.optional(
    v.pipe(
      DayReportVo,
      v.description('Что с записью дня в polis; записи не начинали — нет поля'),
    ),
  ),
  weekReport: v.optional(
    v.pipe(
      DayReportVo,
      v.description(
        'Что с записью прошедшей недели в polis: только у понедельника; записи не начинали — нет поля',
      ),
    ),
  ),
});

export type StudyDayState = v.InferOutput<typeof StudyDayState>;
