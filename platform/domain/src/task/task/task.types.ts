import type { Timestamp } from 'dmg-core';
import type { TaskRefs, TaskView } from './task.state';

/** Сутки в мс — счёт сроков дела и напоминаний. */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Первое напоминание о деле без срока — через столько суток от момента дела. */
export const REMIND_FIRST_AFTER_DAYS = 3;

/** Повтор напоминания о деле без срока — через столько суток от прошлого. */
export const REMIND_REPEAT_AFTER_DAYS = 7;

/** Пауза исполнителя: после сводки следующая — не раньше, чем через столько суток (кроме дела со сроком). */
export const REMIND_PAUSE_DAYS = 3;

/**
 * Запас ко всем порогам «прошло N суток»: время прогона `dailyAt` плавает
 * на миллисекунды–секунды, без запаса порог «ровно 7 (3) суток» срабатывал
 * бы через раз. «Пора» — прошло не меньше N сут − запас; пауза — меньше
 * 3 сут − запас.
 */
export const REMIND_SLACK_MS = 60 * 60 * 1000;

/** Дело со сроком напоминается один раз, когда до срока осталось столько дней или меньше (счёт — вверх). */
export const REMIND_DEADLINE_DAYS = 2;

/**
 * Час сводки по UTC — 09:00 по школе (UTC+5): напоминания приходят днём, не
 * в ночное окно (D-90, расписание Job — в UTC).
 */
export const REMIND_AT = { hour: 4, minute: 0 } as const;

/** Вход открытия задачи: id даёт прикладной слой, остальное — владелец дела. */
export type OpenTask = {
  readonly uuid: string;
  readonly kind: string;
  readonly key: string;
  readonly refs: TaskRefs;
  readonly executorId: string;
  /** Громко: событие «дело открыто» исполнителю; тихо — сверка и дело о собственном действии. */
  readonly announce: boolean;
  /** До когда дело ждёт (окно отзывов); нет — дело без срока. */
  readonly expiresAt?: Timestamp;
};

/**
 * Пора ли напомнить исполнителю о деле:
 * - `none` — нет;
 * - `regular` — дело без срока ждёт дольше порога;
 * - `deadline` — до срока дела осталось `REMIND_DEADLINE_DAYS` дней или меньше.
 */
export type ReminderDue = 'none' | 'regular' | 'deadline';

/** Сводка исполнителю: дела по давности и сколько всего открытых дел у него. */
export type RemindersDue = {
  readonly tasks: readonly TaskView[];
  readonly total: number;
};
