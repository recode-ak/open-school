import type { WaitingTask } from '../waiting-task';
import type { TaskView } from './task-mark.state';

/** Сутки в мс — счёт сроков задачи и напоминаний. */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Первое напоминание о задаче без срока — через столько суток ожидания. */
export const REMIND_FIRST_AFTER_DAYS = 3;

/** Повтор напоминания о задаче без срока — через столько суток от прошлого. */
export const REMIND_REPEAT_AFTER_DAYS = 7;

/** Пауза человека: после сводки следующая — не раньше, чем через столько суток (кроме задачи со сроком). */
export const REMIND_PAUSE_DAYS = 3;

/** Запас ко всем порогам «прошло N суток»: миг открытия и миг 9:00 — разные. */
export const REMIND_SLACK_MS = 60 * 60 * 1000;

/** Задача со сроком напоминается один раз, когда до срока осталось столько дней или меньше (счёт — вверх). */
export const REMIND_DEADLINE_DAYS = 2;

/** Час сводки по UTC — 09:00 по школе (UTC+5). */
export const REMIND_AT = { hour: 4 } as const;

/** С этого часа по UTC сводок нет — 21:00 по школе. */
export const REMIND_UNTIL = { hour: 16 } as const;

export type CreateTaskMark = {
  readonly uuid: string;
  readonly task: WaitingTask;
  readonly personId: string;
};

/**
 * Пора ли напомнить о задаче:
 * - `none` — нет;
 * - `regular` — задача без срока ждёт дольше порога;
 * - `deadline` — до срока задачи осталось `REMIND_DEADLINE_DAYS` дней или меньше.
 */
export type ReminderDue = 'none' | 'regular' | 'deadline';

/** Сводка человеку: задачи по давности и сколько всего задач его ждёт. */
export type RemindersDue = {
  readonly tasks: readonly TaskView[];
  readonly total: number;
};
