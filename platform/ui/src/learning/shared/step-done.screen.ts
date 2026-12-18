import {
  EndSessionUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  StartSessionUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../my-study/study-hub.screen';
import { PAUSE_TEXTS } from './pause-data';
import {
  ProgramCurrentStep,
  ProgramSessionSummary,
  ProgramStaleResult,
  ProgramStepProgress,
} from './program-data';
import {
  LESSON_INTERFACES,
  LESSON_MODULES,
  LESSON_PATTERNS,
  PROGRAM_STREAM,
  PROJECT_INTRO,
  PROJECT_PATTERNS,
  PROJECT_TITLE,
  STEP_INTERFACES,
  STEP_PATTERNS,
  STUDENT_RECORD,
} from './program-examples';
import { StudyStepScreenDef } from './study-step.screen';

/**
 * Экран «шаг завершён»: уровень и адрес — в параметрах, итог считается
 * заново по дереву прогресса, поэтому старое открытие идемпотентно. Уровень
 * сверяется с деревом: расхождение — `stale`, итог не показывается. Аудитория —
 * `canManage` и запись студента. `next` — текущий шаг живой записи.
 */
export const StepDoneScreenDef = ScreenDef.define({
  name: 'stepDone',
  label: 'Шаг завершён',
  description:
    'Итог завершения шага: три уровня — урок (имя урока, прогресс модуля и проекта), проект (имя проекта, прогресс модуля), программа (только прогресс модуля); названия и прогресс урока и проекта — в данных, у программы их нет. Данные — `contentSnapshot` из `GetStreamUcDef` и дерево `GetStudentProgressUcDef`; аудитория — `canManage` и запись `GetStudentInStreamUcDef`. Уровень и адрес завершённого — в параметрах; уровень сверяется с деревом: если урок или проект пройден не целиком, а у программы есть текущий шаг, — `stale` вместо итога. `next` — текущий шаг живой записи: он есть у урока и проекта, нет у программы, у закрытой записи и когда программа пройдена; поэтому повторное открытие по старой ссылке идемпотентно. Следующее действие выбирает занятие: идёт — «Следующий урок» / «Следующий проект» и «Завершить занятие»; занятия нет — «Начать занятие» на текущий шаг вместо них; у программы — итог конца программы: занятие закрыто им самим, блок с итогом и «Моя учёба». Данных нет, итог устарел и запись закрыта — только «Моя учёба»: «К программе» на этом экране нет.',
  hint: 'Что закончилось: урок, проект или программа',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    level: v.pipe(
      v.picklist(['lesson', 'project', 'program'], 'уровня завершения'),
      v.description(
        'Что закончилось: последний шаг урока, проекта или всего модуля',
      ),
    ),
    projectId: F.uuid('проекта'),
    lessonId: F.uuid('урока'),
  }),
  reads: [GetStreamUcDef, GetStudentInStreamUcDef, GetStudentProgressUcDef],
  data: v.object({
    stale: v.optional(ProgramStaleResult),
    done: v.optional(
      v.pipe(
        v.object({
          level: v.pipe(
            v.picklist(['lesson', 'project', 'program'], 'уровня завершения'),
            v.description('Что закончилось: урок, проект или программа'),
          ),
          title: v.optional(
            v.pipe(
              v.string(),
              v.description(
                'Название завершённого урока или проекта; у программы его нет',
              ),
            ),
          ),
          module: v.pipe(
            ProgramStepProgress,
            v.description('Прогресс по модулю целиком'),
          ),
          project: v.optional(
            v.pipe(
              ProgramStepProgress,
              v.description(
                'Прогресс по проекту — только на уровне урока: проект позади',
              ),
            ),
          ),
          next: v.optional(
            v.pipe(
              ProgramCurrentStep,
              v.description(
                'Текущий шаг живой записи; нет — программа пройдена или запись закрыта',
              ),
            ),
          ),
          studentId: F.uuid('записи студента'),
          sessionOpen: F.boolean('занятие идёт'),
          closed: v.optional(
            v.pipe(
              ProgramSessionSummary,
              v.description(
                'Итог занятия, которое закрыл конец программы; есть только у уровня программы',
              ),
            ),
          ),
        }),
        v.description(
          'Итог завершения; нет — адрес не из снимка или аудитория не студент',
        ),
      ),
    ),
  }),
  actions: {
    nextLesson: {
      label: '▶️ Следующий урок',
      description: 'Текущий шаг студента по дереву прогресса — урок закончен.',
      hint: 'Перейти к следующему уроку модуля',
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    nextProject: {
      label: '▶️ Следующий проект',
      description:
        'Текущий шаг студента по дереву прогресса — проект закончен.',
      hint: 'Перейти к следующему проекту модуля',
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    begin: {
      label: '▶️ Начать занятие',
      description:
        'Открывает занятие и ведёт на текущий шаг: занятие закрыто, а следующий шаг ждёт.',
      hint: 'Начать занятие и перейти к текущему шагу',
      uc: StartSessionUcDef,
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    end: {
      label: '⏹ Завершить занятие',
      description: 'Закрывает идущее занятие; итог — в хабе учёбы.',
      hint: 'Закончить занятие, время перестанет идти',
      uc: EndSessionUcDef,
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    toStudy: {
      label: '🎓 Моя учёба',
      description: 'Хаб учёбы своей записи.',
      hint: 'К учёбе: занятие, программа и прогресс',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
  },
  catches: [StudentErrors.STUDY_CLOSED, StudentErrors.SESSION_NOT_OPEN],
  notes: {
    pauseEnded: {
      label: PAUSE_TEXTS.ended,
      description: '«Начать занятие» кончило паузу: заметка над шагом занятия.',
    },
  },
  examples: {
    lessonInSession: {
      label: 'Урок пройден, занятие идёт',
      description:
        'Студент закончил последний шаг урока при открытом занятии: «Следующий урок» и «Завершить занятие».',
      params: {
        streamId: PROGRAM_STREAM,
        level: 'lesson',
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
      },
      data: {
        done: {
          level: 'lesson',
          title: 'Модули и компоненты',
          module: { completed: 3, total: 5 },
          project: { completed: 3, total: 4 },
          next: {
            projectId: PROJECT_INTRO,
            lessonId: LESSON_INTERFACES,
            stepId: STEP_INTERFACES,
          },
          studentId: STUDENT_RECORD,
          sessionOpen: true,
        },
      },
    },
    projectInSession: {
      label: 'Проект пройден, занятие идёт',
      description:
        'Студент закончил последний шаг проекта при открытом занятии: «Следующий проект» и «Завершить занятие».',
      params: {
        streamId: PROGRAM_STREAM,
        level: 'project',
        projectId: PROJECT_INTRO,
        lessonId: LESSON_INTERFACES,
      },
      data: {
        done: {
          level: 'project',
          title: PROJECT_TITLE,
          module: { completed: 4, total: 5 },
          next: {
            projectId: PROJECT_PATTERNS,
            lessonId: LESSON_PATTERNS,
            stepId: STEP_PATTERNS,
          },
          studentId: STUDENT_RECORD,
          sessionOpen: true,
        },
      },
    },
    lessonNoSession: {
      label: 'Урок пройден, занятие закрыто',
      description:
        'Занятие закрылось по таймеру, пока открыт итог: следующий шаг ждёт — «Начать занятие».',
      params: {
        streamId: PROGRAM_STREAM,
        level: 'lesson',
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
      },
      data: {
        done: {
          level: 'lesson',
          title: 'Модули и компоненты',
          module: { completed: 3, total: 5 },
          project: { completed: 3, total: 4 },
          next: {
            projectId: PROJECT_INTRO,
            lessonId: LESSON_INTERFACES,
            stepId: STEP_INTERFACES,
          },
          studentId: STUDENT_RECORD,
          sessionOpen: false,
        },
      },
    },
    programClosed: {
      label: 'Программа пройдена, занятие закрыто',
      description:
        'Студент закончил последний шаг модуля: занятие закрыто концом программы, итог занятия — блоком.',
      params: {
        streamId: PROGRAM_STREAM,
        level: 'program',
        projectId: PROJECT_PATTERNS,
        lessonId: LESSON_INTERFACES,
      },
      data: {
        done: {
          level: 'program',
          module: { completed: 5, total: 5 },
          studentId: STUDENT_RECORD,
          sessionOpen: false,
          closed: { durationMinutes: 85, steps: 4 },
        },
      },
    },
    stale: {
      label: 'Итог устарел',
      description:
        'Старая ссылка или повторная запись: уровень завершения не сходится с деревом прогресса — итог не показывается, остаётся «Моя учёба».',
      params: {
        streamId: PROGRAM_STREAM,
        level: 'program',
        projectId: PROJECT_PATTERNS,
        lessonId: LESSON_INTERFACES,
      },
      data: { stale: true },
    },
    missing: {
      label: 'Данных нет',
      description:
        'Не студент потока или адрес не из снимка: итога нет, остаётся «Моя учёба».',
      params: {
        streamId: PROGRAM_STREAM,
        level: 'lesson',
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
      },
      data: {},
    },
  },
});
