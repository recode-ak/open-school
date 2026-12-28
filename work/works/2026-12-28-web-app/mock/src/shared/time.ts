/**
 * Время — всегда в поясе человека. «Сейчас» приходит параметром: часов
 * компьютера здесь нет.
 */
import { count } from './words.ts';

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

/** Часы и минуты в поясе: `19:10`. */
export const clockTime = (at: number, timeZone: string): string =>
  new Intl.DateTimeFormat('ru', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(at);

/** «19:40–20:53» — не рвётся на краю строки. */
export const clockRange = (from: number, to: number, timeZone: string) =>
  `${clockTime(from, timeZone)}\u2060–\u2060${clockTime(to, timeZone)}`;

/** Порядковый номер календарного дня в поясе — чтобы считать разницу дней. */
const dayNumber = (at: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(at);
  const part = (type: string) =>
    Number(parts.find((candidate) => candidate.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day')) / DAY;
};

/** Сколько календарных дней назад по часам человека: 0 — сегодня. */
export const daysAgo = (at: number, now: number, timeZone: string): number =>
  dayNumber(now, timeZone) - dayNumber(at, timeZone);

/** «сегодня», «вчера», «3 дня назад», дальше недели — «12 декабря». */
export const dayWords = (at: number, now: number, timeZone: string): string => {
  const days = daysAgo(at, now, timeZone);
  if (days === 0) return 'сегодня';
  if (days === 1) return 'вчера';
  if (days > 1 && days <= 7)
    return `${count(days, ['день', 'дня', 'дней'])} назад`;
  return new Intl.DateTimeFormat('ru', {
    timeZone,
    day: 'numeric',
    month: 'long',
  }).format(at);
};

/** Календарный день без пояса, `2026-12-16` → «16 декабря». */
export const dayTitle = (day: string): string =>
  new Intl.DateTimeFormat('ru', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  }).format(Date.parse(`${day}T00:00:00Z`));

// --- Дни календаря, `2026-12-16`: без часов и пояса ---

const dayOfNumber = (number: number): string =>
  new Date(number * DAY).toISOString().slice(0, 10);

/** Календарный день момента в поясе. */
export const dayOf = (at: number, timeZone: string): string =>
  dayOfNumber(dayNumber(at, timeZone));

export const addDays = (day: string, days: number): string =>
  dayOfNumber(Date.parse(`${day}T00:00:00Z`) / DAY + days);

/** Сколько дней от `from` до `to`. */
export const daysBetween = (from: string, to: string): number =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY;

/** «понедельник». */
export const weekday = (day: string): string =>
  new Intl.DateTimeFormat('ru', { timeZone: 'UTC', weekday: 'long' }).format(
    Date.parse(`${day}T00:00:00Z`),
  );
