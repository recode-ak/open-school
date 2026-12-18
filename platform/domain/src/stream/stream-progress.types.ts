import { F } from 'dmg-core';
import * as v from 'valibot';
import { LagInfoVo, ProgressVo } from './student/student.types';

/**
 * Положение студента в списке потока — доменная классификация, а не
 * маркер: учится (`critical`, `awaiting_outcome`, `lagging`, `on_track`,
 * `paused` — на паузе), завершил (`passed`, `not_mastered`, `unfinished`)
 * или ушёл (`left`). Значок по значению выбирает экран.
 */
export const StandingVo = F.picklist(
  [
    'critical',
    'awaiting_outcome',
    'lagging',
    'on_track',
    'paused',
    'passed',
    'not_mastered',
    'unfinished',
    'left',
  ],
  'положения студента в списке потока',
);
export type Standing = v.InferOutput<typeof StandingVo>;

/** Строка списка студентов потока. */
export const StreamProgressRowVo = v.pipe(
  v.object({
    studentId: F.uuid('записи студента'),
    userId: F.uuid('студента'),
    standing: StandingVo,
    progress: v.pipe(ProgressVo, v.description('Прогресс по шагам программы')),
    lag: v.pipe(
      LagInfoVo,
      v.description(
        'Отставание как есть: у ждущего итога и на паузе остаётся, хотя положение — awaiting_outcome или paused',
      ),
    ),
    pauseLastDay: v.optional(
      F.string(
        'Последний день идущей паузы — ГГГГ-ММ-ДД дня школы; есть только при положении paused',
      ),
    ),
  }),
  v.description('Студент в списке потока'),
);
export type StreamProgressRow = v.InferOutput<typeof StreamProgressRowVo>;

/**
 * Сводка списка потока: `total = studying + left + passed + notMastered +
 * unfinished`; `awaitingOutcome` и `paused` — части `studying`.
 */
export const StreamProgressSummaryVo = v.pipe(
  v.object({
    total: F.int('Студентов в потоке'),
    studying: F.int('Учащихся, включая ждущих итога и на паузе'),
    left: F.int('Ушедших из потока'),
    passed: F.int('Прошедших модуль'),
    notMastered: F.int('Прошедших, но не освоивших модуль'),
    unfinished: F.int('Не прошедших модуль'),
    awaitingOutcome: F.int('Прошедших программу и ждущих итога'),
    paused: F.int('Учащихся на паузе'),
  }),
  v.description('Сводка по студентам потока'),
);
export type StreamProgressSummary = v.InferOutput<
  typeof StreamProgressSummaryVo
>;

/** Список студентов потока: сводка и строки. */
export const StreamProgressVo = v.object({
  summary: StreamProgressSummaryVo,
  students: v.pipe(
    v.array(StreamProgressRowVo),
    v.description(
      'Студенты потока: критично отстающие, ждущие итога, отстающие, идущие по графику, на паузе, затем завершившие и ушедшие; внутри — по убыванию прогресса',
    ),
  ),
});
export type StreamProgress = v.InferOutput<typeof StreamProgressVo>;
