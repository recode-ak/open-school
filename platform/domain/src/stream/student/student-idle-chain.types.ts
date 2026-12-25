import type { StudentState, StudyPause } from './student.state';

/** Поля записи, которые читает правило простоя (`StudentIdleChain`). */
export type IdleRecord = Pick<
  StudentState,
  | 'status'
  | 'enrolledAt'
  | 'activeSince'
  | 'notices'
  | 'mentorKeep'
  | 'lapseWarnings'
  | 'pauses'
>;

/**
 * Что обходу пора сделать с цепочкой срока без занятий: предупредить
 * студента, предупредить ментора или тихо снять недействительные
 * предупреждения. Варианты взаимоисключающие.
 */
export type LapseStep = 'student' | 'mentor' | 'reset';

/**
 * Ответ правила обхода: дни простоя, отметки 3/7, шаг цепочки срока и конец
 * паузы — `close` (истёкшая незакрытая пауза) и `pauseEnd` (её конец даёт
 * задачу студенту).
 */
export type DueNotices = {
  readonly days: number;
  readonly student: boolean;
  readonly mentor: boolean;
  readonly lapse?: LapseStep;
  readonly close?: StudyPause;
  readonly pauseEnd: boolean;
  /** Обходу есть что делать: отметка, шаг цепочки или закрытие паузы. */
  readonly pending: boolean;
};
