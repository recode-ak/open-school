import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Entity учебного дня потока: одна запись на поток и день, в ней — только то,
 * что школа об этом дне уже сделала. Шагов, минут и текстов здесь нет: их
 * заново считает `StudyDayDqs`, и копия разошлась бы с записями студентов.
 */
/**
 * Запись итога дня в полис потока: `pending` — начата и не подтверждена,
 * `sent` — лежит, `skipped` — polis не примет, `erasing` — ментор просит
 * стереть, `erased` — стёрта. Слов здесь нет: их считают заново.
 */
export const DAY_REPORT_STATUSES = [
  'pending',
  'sent',
  'skipped',
  'erasing',
  'erased',
] as const;

export const StudyDayState = v.object({
  ...BaseEntityFields,
  streamId: F.uuid('потока'),
  day: F.string('День школы — ГГГГ-ММ-ДД'),
  summarySentAt: v.optional(F.timestamp('отправки вечерней сводки')),
  report: v.optional(
    v.pipe(
      v.object({
        status: F.picklist(DAY_REPORT_STATUSES, 'что с записью дня в polis'),
        askedBy: v.optional(F.uuid('просившего стереть')),
      }),
      v.description('Что с записью дня в polis; записи не начинали — нет поля'),
    ),
  ),
});

export type StudyDayState = v.InferOutput<typeof StudyDayState>;
