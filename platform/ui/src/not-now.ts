import { CoreErrors } from 'dmg-core';

/** Сервис не ответил: что именно не вышло, человеку не важно — повтор доведёт. */
export const NOT_NOW =
  'Сейчас не получилось. Попробуй ещё раз через несколько минут.';

/**
 * Те же слова по коду отказа — для `caught` представлений: стоят над формой, где
 * введённое цело, и вместо экрана, который не открылся.
 */
export const NOT_NOW_TEXTS: Readonly<Record<string, string>> = {
  [CoreErrors.SERVICE_UNAVAILABLE.code]: NOT_NOW,
  [CoreErrors.SERVER_INTERNAL.code]: NOT_NOW,
};

/** Отказы, при которых введённое остаётся на форме: повтор ничего не задвоит. */
export const NOT_NOW_CATCHES = [
  { error: CoreErrors.SERVICE_UNAVAILABLE, form: true },
  { error: CoreErrors.SERVER_INTERNAL, form: true },
] as const;
