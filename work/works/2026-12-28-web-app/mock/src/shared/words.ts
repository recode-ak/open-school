/** Слова с числами: «1 шаг», «3 шага», «5 шагов». */

type Forms = readonly [one: string, few: string, many: string];

const rules = new Intl.PluralRules('ru');

export const plural = (n: number, [one, few, many]: Forms): string => {
  const form = rules.select(n);
  return form === 'one' ? one : form === 'few' ? few : many;
};

export const count = (n: number, forms: Forms): string =>
  `${n}\u00a0${plural(n, forms)}`;

export const steps = (n: number) => count(n, ['шаг', 'шага', 'шагов']);
export const lessons = (n: number) => count(n, ['урок', 'урока', 'уроков']);
export const projects = (n: number) => count(n, ['проект', 'проекта', 'проектов']);
export const days = (n: number) => count(n, ['день', 'дня', 'дней']);
export const tasks = (n: number) => count(n, ['задача', 'задачи', 'задач']);
export const minutes = (n: number) => count(n, ['минута', 'минуты', 'минут']);
/** «через 1 минуту», «через 10 минут». */
export const inMinutes = (n: number) =>
  `через ${count(n, ['минуту', 'минуты', 'минут'])}`;

/** Коротко, для строки занятия: «12 мин», «1 ч 5 мин». */
export const shortDuration = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const rest = `${totalMinutes % 60}\u00a0мин`;
  return hours > 0 ? `${hours}\u00a0ч ${rest}` : rest;
};

/** «14 минут», «1 час 5 минут»; меньше минуты — словами. */
export const duration = (totalMinutes: number): string => {
  if (totalMinutes < 1) return 'меньше минуты';
  const hours = Math.floor(totalMinutes / 60);
  const rest = totalMinutes % 60;
  const parts = [
    hours > 0 ? count(hours, ['час', 'часа', 'часов']) : null,
    rest > 0 ? minutes(rest) : null,
  ];
  return parts.filter((part) => part !== null).join(' ');
};

/** «О-нотация» не рвётся после дефиса: перед ним одна буква. */
export const unbroken = (text: string): string =>
  text.replace(/(?<=(?:^|\s)\p{L})-/gu, '-\u2060');
