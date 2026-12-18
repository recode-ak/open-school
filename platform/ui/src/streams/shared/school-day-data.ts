import * as v from 'valibot';

/**
 * Поле дня школы `ГГГГ-ММ-ДД` в данных экранов и уведомлений о паузе и
 * простое: `what` — что за день. Одна схема на модули `streams` и `learning`.
 */
export const SchoolDayField = (what: string) =>
  v.pipe(v.string(), v.description(`${what} — ГГГГ-ММ-ДД дня школы`));
