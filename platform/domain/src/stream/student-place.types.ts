import { F } from 'dmg-core';
import * as v from 'valibot';

/** Место студента в программе потока: урок или «программа пройдена». */
export const StudentPlaceVo = v.pipe(
  v.variant('status', [
    v.object({
      status: v.literal('lesson'),
      project: F.int('Номер учебного проекта в программе потока'),
      projects: F.int('Проектов в программе'),
      lesson: F.int('Номер урока в проекте'),
      lessons: F.int('Уроков в проекте'),
      lessonTitle: F.string('Название урока'),
    }),
    v.object({ status: v.literal('programDone') }),
  ]),
  v.description('Где студент в программе потока'),
);
export type StudentPlace = v.InferOutput<typeof StudentPlaceVo>;
