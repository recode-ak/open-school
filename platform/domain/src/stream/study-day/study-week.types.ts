import { F } from 'dmg-core';
import * as v from 'valibot';
import { StudentPlaceVo } from '../student-place.types';
import { DayPersonVo } from './study-day.types';

/** Сделанное за неделю — в сводках студенту и ментору одно и то же. */
const WeekEffortVo = v.object({
  steps: F.int('Своих шагов за неделю'),
  minutes: F.int('Полных минут в занятиях за неделю'),
  days: F.int('Учебных дней за неделю'),
  stepsBefore: v.optional(
    F.int(
      'Своих шагов неделей раньше; полных дней для учёбы тогда меньше двух — нет поля',
    ),
  ),
  place: v.optional(StudentPlaceVo),
});

/** Сводка студенту: что закончено, сколько сделано и где он теперь. */
export const StudentWeekSummaryVo = v.object({
  ...DayPersonVo.entries,
  ...WeekEffortVo.entries,
  finishedLessons: F.int('Уроков закончено за неделю'),
  finishedProjects: v.pipe(
    v.array(
      v.object({
        number: F.int('Номер учебного проекта в программе потока'),
        title: F.string('Название проекта'),
      }),
    ),
    v.description('Проекты, законченные за неделю, в порядке программы'),
  ),
});
export type StudentWeekSummary = v.InferOutput<typeof StudentWeekSummaryVo>;

/** Строка ментору об учившемся. */
export const WeekStudiedRowVo = v.object({
  ...DayPersonVo.entries,
  ...WeekEffortVo.entries,
});
export type WeekStudiedRow = v.InferOutput<typeof WeekStudiedRowVo>;

/** Строка ментору о том, кто за неделю не учился. */
export const WeekAbsentRowVo = v.object({
  ...DayPersonVo.entries,
  place: v.optional(StudentPlaceVo),
  lastStepDay: v.optional(
    F.string('День последнего своего шага; шагов ещё не было — нет поля'),
  ),
});
export type WeekAbsentRow = v.InferOutput<typeof WeekAbsentRowVo>;

/** Не учившийся на паузе. */
export const WeekPausedRowVo = DayPersonVo;
export type WeekPausedRow = v.InferOutput<typeof WeekPausedRowVo>;

/** Сводка недели потока: что сказать каждому учившемуся и что — ментору. */
export type StreamWeekSummary = {
  readonly streamTitle: string;
  readonly mentorId: string;
  /** Проектов в программе потока. */
  readonly projects: number;
  /** Учившиеся и те, от кого учёбы ждали (`StudyWeekDqs`). */
  readonly total: number;
  /** Сколько из `total` учились неделей раньше; сравнить не с чем — нет поля. */
  readonly studiedBefore?: number;
  /** Сводки студентам. */
  readonly students: StudentWeekSummary[];
  /** Ментору — не учившиеся: последний шаг давно — выше. */
  readonly absent: WeekAbsentRow[];
  /** Ментору — учившиеся слабо: больше шагов — выше. */
  readonly weak: WeekStudiedRow[];
  /** Ментору — остальные учившиеся: больше шагов — выше. */
  readonly others: WeekStudiedRow[];
  /** Ментору — не учившиеся на паузе. */
  readonly paused: WeekPausedRow[];
};

/** О какой неделе говорим: первый и последний день, `ГГГГ-ММ-ДД`. */
export type SummaryWeek = {
  readonly firstDay: string;
  readonly lastDay: string;
};
