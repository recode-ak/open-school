import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StandingVo } from '../../stream-progress.types';
import { StudentArDef, StudentView } from '../student.ar';
import { StudentErrors } from '../student.errors';
import {
  LessonStepsVo,
  NavigationTreeVo,
  ProgressVo,
  StepPositionVo,
  StudentCardVo,
} from '../student.types';
import { PauseStateVo } from '../study-pauses.types';

/**
 * Прогресс студента: запись и расчёты по снимку контента потока (`progress`),
 * нужные экранам, — бот видит только контракт, а не DQS. `step` и
 * `lesson` заполняются только при переданных `stepId`/`lessonId`; потока нет
 * — нет и `progress`.
 */
export const GetStudentProgressUcDef = UseCaseDef.define({
  name: 'getStudentProgress',
  label: 'Прогресс студента',
  description:
    'Запись студента и расчёты прогресса по программе потока: модуль, проекты, карточка, пауза в учёбе (идущая, счёт и остаток за поток), дерево навигации, шаг и урок. Прогресс студентов публичен (решение Нурболата 2026-11-28).',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user', 'guest'],
  visible: true,
  policy: allowAll,
  input: v.object({
    studentId: F.uuid('записи студента'),
    stepId: v.pipe(
      v.optional(F.uuid('шага')),
      v.description('Шаг, для которого нужны позиция и прогресс урока'),
    ),
    lessonId: v.pipe(
      v.optional(F.uuid('урока')),
      v.description('Урок, шаги которого нужны'),
    ),
  }),
  output: v.object({
    student: StudentView,
    progress: v.optional(
      v.pipe(
        v.object({
          module: v.pipe(ProgressVo, v.description('Прогресс по шагам модуля')),
          projects: v.pipe(
            ProgressVo,
            v.description('Прогресс по проектам модуля'),
          ),
          awaitsOutcome: F.boolean(
            'Программа пройдена, итога нет — запись ждёт решения ментора',
          ),
          awaitsOutcomeSince: v.optional(
            F.timestamp(
              'с какого момента запись ждёт итога: поздняя отметка шага; есть, когда ждёт',
            ),
          ),
          days: v.pipe(
            v.optional(F.int('Дней в обучении')),
            v.description(
              'Дней в обучении по дням школы: от дня зачисления (первый день) до конца участия, у живой записи — до сегодня; у заявки и отклонённой — нет',
            ),
          ),
          studyMs: v.pipe(
            v.optional(F.int('Время на шагах, мс')),
            v.description(
              'Сумма времени в занятиях по шагам, миллисекунд; данных о времени нет — поля нет',
            ),
          ),
          graduatedAt: v.pipe(
            v.optional(F.timestamp('Момент выпуска')),
            v.description('Момент выпуска; у живой и ушедшей записи поля нет'),
          ),
          standing: v.pipe(
            StandingVo,
            v.description(
              'Положение записи в потоке — то же, что строка getStreamProgress',
            ),
          ),
          card: StudentCardVo,
          pause: PauseStateVo,
          tree: NavigationTreeVo,
          step: v.optional(
            v.pipe(
              v.object({
                position: v.pipe(
                  v.optional(StepPositionVo),
                  v.description('Позиция шага в программе; шага нет — пусто'),
                ),
                lessonProgress: v.pipe(
                  ProgressVo,
                  v.description('Прогресс в уроке этого шага'),
                ),
              }),
              v.description('Шаг, заданный в запросе'),
            ),
          ),
          lesson: v.optional(LessonStepsVo),
        }),
        v.description('Расчёты по снимку контента потока'),
      ),
    ),
  }),
  errors: [StudentErrors.NOT_FOUND],
});

/** Прогресс студента: запись и расчёты по программе потока. */
export type StudentProgress = OutputOf<typeof GetStudentProgressUcDef>;
