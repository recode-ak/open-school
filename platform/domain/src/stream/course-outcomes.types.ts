import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Чем кончилась учёба по курсу. Слова исходов в описаниях — как на экранах:
 * по ним агент и отвечает.
 */
export const CourseOutcomesVo = v.pipe(
  v.object({
    started: F.int(
      'Начали: участия в законченных потоках; человек в двух потоках — дважды. Равно сумме исходов',
    ),
    passed: F.int('Пройден: ментор засчитал модуль'),
    notMastered: F.int('Пройден, но не освоен'),
    unfinished: F.int('Не пройден: такой итог поставил ментор'),
    noOutcome: F.int(
      'Без итога: поток закончен, а ментор итог не поставил; прошёл ли человек, неизвестно — это не «не пройден»',
    ),
    left: v.pipe(
      v.object({
        total: F.int('Ушли до конца потока'),
        voluntary: F.int('Из них ушли сами'),
        stopped: F.int('Из них перестали учиться'),
        unknown: F.int('Из них причина не записана'),
      }),
      v.description('Ушедшие и почему'),
    ),
  }),
  v.description('Итоги курса'),
);
export type CourseOutcomes = v.InferOutput<typeof CourseOutcomesVo>;
