import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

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
});

export type StudyDayState = v.InferOutput<typeof StudyDayState>;
