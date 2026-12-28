import { F } from 'dmg-core';
import * as v from 'valibot';

/** Уроки или проекты дня — готовыми названиями, в порядке программы. */
const TitlesField = (what: string) =>
  v.pipe(
    v.object({
      finished: v.pipe(
        v.array(v.string()),
        v.description(`${what}: закончены`),
      ),
      started: v.pipe(v.array(v.string()), v.description(`${what}: начаты`)),
    }),
    v.description(`${what} дня: закончены и начаты`),
  );

/**
 * Сделанное за день в сводках «Итог дня». Одна схема на модули `learning`
 * (студенту о себе) и `streams` (ментору о потоке).
 */
export const DayWorkField = v.object({
  steps: F.int('Своих шагов за день'),
  minutes: F.int('Полных минут в занятиях'),
  lessons: TitlesField('Уроки'),
  projects: TitlesField('Проекты'),
  lesson: v.optional(F.string('Урок, на котором остановились')),
});
export type DayWork = v.InferOutput<typeof DayWorkField>;

/**
 * Вчерашнее, о котором сводка ещё не говорила: `whole` — весь день (сводки
 * вчера не было), `late` — после 22:00, `more` — после 22:00 сверх сказанного.
 */
export const YesterdayWorkField = v.object({
  part: F.picklist(['whole', 'late', 'more'], 'какая часть вчерашнего дня'),
  steps: F.int('Своих шагов'),
  minutes: F.int('Полных минут в занятиях'),
});
export type DayWorkYesterday = v.InferOutput<typeof YesterdayWorkField>;
