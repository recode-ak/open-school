import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Сводка участия на карточке человека: сколько потоков учился, сколько вёл,
 * сколько курсов написал. Ключ есть — достижение
 * есть; источника нет или чтение не удалось — ключа нет. О чём сервис
 * промолчал, говорит `SilentKindsVo` рядом.
 */
export const ParticipationVo = v.object({
  student: v.pipe(
    v.optional(F.int('Потоков, где человек учился')),
    v.description('Участия в потоках; нет — человек не учился'),
  ),
  mentor: v.pipe(
    v.optional(F.int('Потоков, которые вёл человек')),
    v.description('Потоки ментора; нет — не вёл'),
  ),
  author: v.pipe(
    v.optional(
      v.object({
        courses: F.int('Курсов автора'),
      }),
    ),
    v.description('Авторство; курсов нет — нет'),
  ),
});

/** Сводка участия на карточке человека. */
export type ParticipationVo = v.InferOutput<typeof ParticipationVo>;
