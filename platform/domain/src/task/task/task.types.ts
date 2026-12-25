import type { Timestamp } from 'dmg-core';
import type { TaskRefs, TaskView } from './task.state';

/** Сутки в мс — счёт сроков задачи и напоминаний. */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Первое напоминание о задаче без срока — через столько суток от момента задачи. */
export const REMIND_FIRST_AFTER_DAYS = 3;

/** Повтор напоминания о задаче без срока — через столько суток от прошлого. */
export const REMIND_REPEAT_AFTER_DAYS = 7;

/** Пауза исполнителя: после сводки следующая — не раньше, чем через столько суток (кроме задачи со сроком). */
export const REMIND_PAUSE_DAYS = 3;

/**
 * Запас ко всем порогам «прошло N суток»: время прогона `dailyAt` плавает
 * на миллисекунды–секунды, без запаса порог «ровно 7 (3) суток» срабатывал
 * бы через раз. «Пора» — прошло не меньше N сут − запас; пауза — меньше
 * 3 сут − запас.
 */
export const REMIND_SLACK_MS = 60 * 60 * 1000;

/** Задача со сроком напоминается один раз, когда до срока осталось столько дней или меньше (счёт — вверх). */
export const REMIND_DEADLINE_DAYS = 2;

/**
 * Час сводки по UTC — 09:00 по школе (UTC+5): напоминания приходят днём, не
 * в ночное окно (D-90, расписание Job — в UTC).
 */
export const REMIND_AT = { hour: 4, minute: 0 } as const;

/** Вход открытия задачи: id даёт прикладной слой, остальное — владелец задачи. */
export type OpenTask = {
  readonly uuid: string;
  readonly kind: string;
  readonly key: string;
  readonly refs: TaskRefs;
  readonly executorId: string;
  /** Громко: событие «задача открыта» исполнителю; тихо — сверка и задача о собственном действии. */
  readonly announce: boolean;
  /** До когда задача ждёт (окно отзывов); нет — задача без срока. */
  readonly expiresAt?: Timestamp;
};

/**
 * Пора ли напомнить исполнителю о задаче:
 * - `none` — нет;
 * - `regular` — задача без срока ждёт дольше порога;
 * - `deadline` — до срока задачи осталось `REMIND_DEADLINE_DAYS` дней или меньше.
 */
export type ReminderDue = 'none' | 'regular' | 'deadline';

/** Сводка исполнителю: задачи по давности и сколько всего открытых задач у него. */
export type RemindersDue = {
  readonly tasks: readonly TaskView[];
  readonly total: number;
};
