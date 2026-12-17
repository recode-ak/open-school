import * as v from 'valibot';

/**
 * Дни без занятий в сообщениях цепочки «перестал учиться»: из события
 * предупреждения или из чтения простоя.
 */
export const LapseDays = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.description('Полных дней без занятий'),
);
