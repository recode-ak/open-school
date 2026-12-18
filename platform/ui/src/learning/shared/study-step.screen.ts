import {
  CompleteStepUcDef,
  EndSessionUcDef,
  GetStreamStepUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  StartSessionUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamTitle } from '../../streams/shared/inactivity-data';
import { StudyHubScreenDef } from '../my-study/study-hub.screen';
import { PAUSE_TEXTS } from './pause-data';
import { ProgramStepData } from './program-data';
import {
  LESSON_CRUMB,
  LESSON_MODULES,
  PROGRAM_STREAM,
  PROJECT_CRUMB,
  PROJECT_INTRO,
  STEP_CONTRACT,
  STEP_LAYERS,
  STEP_PLACE,
  STEP_PLACE_LAST,
  STEP_TITLE,
  STUDENT_RECORD,
} from './program-examples';
import { StepDoneScreenDef } from './step-done.screen';

/** Тело шага примеров: короткий текст с разметкой. */
const CONTRACT_BODY = {
  kind: 'text',
  text: '# Контракт модуля\n\nМодуль отдаёт наружу **только** то, что объявлено в `contract.ts`. Всё остальное — внутреннее дело модуля.',
} as const;

/**
 * Шаг занятия — прохождение: карточка шага, как у программы
 * (`ProgramStepData`), плюс необязательная строка о занятии, закрытом в другом
 * потоке, но кнопки — только занятия: «✅ Выполнено» и «⏹ Завершить занятие»,
 * без занятия — «▶️ Начать занятие». Читать программу и листать шаги —
 * `programStep`; сюда ведут хаб и «шаг завершён».
 */
export const StudyStepScreenDef = ScreenDef.define({
  name: 'studyStep',
  label: 'Шаг занятия',
  description:
    'Шаг в занятии: крошки до урока, место шага, статус, полоса урока и тело — как у шага программы, но действия — только прохождения. Данные — как у `programStep` плюс необязательная строка о занятии, закрытом в другом потоке: `contentSnapshot` из `GetStreamUcDef`, прогресс — `GetStudentProgressUcDef`, тело — `GetStreamStepUcDef`, запись — `GetStudentInStreamUcDef`. Если начало или возврат занятия закрыли занятие в другом потоке, адрес несёт этот поток (`closedStreamId`), его название читается из `getStream`, и над карточкой стоит строка «⏹ Занятие в потоке «…» завершено.»; при отказе чтения строки нет; на следующие шаги параметр не переходит. Текущий шаг живой записи: занятие идёт — «Выполнено» (`completeStep`, переход по уровню завершения) и «Завершить занятие»; занятия нет — «Начать занятие», шаг остаётся. Не текущий шаг (устаревшая кнопка, повтор отметки) — «К текущему шагу» в занятии; текущего нет (программа пройдена, запись закрыта) или шага нет — «Моя учёба». Ментор и гость сюда не ходят: им данных прохождения нет.',
  hint: 'Шаг в занятии: прочитать и отметить выполненным',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    projectId: F.uuid('проекта'),
    lessonId: F.uuid('урока'),
    stepId: F.uuid('шага'),
    closedStreamId: v.optional(
      v.pipe(
        F.uuid('закрытого потока'),
        v.description(
          'Поток, где занятие закрыто началом или возвратом этого занятия; только для строки об этом',
        ),
      ),
    ),
  }),
  reads: [
    GetStreamUcDef,
    GetStudentInStreamUcDef,
    GetStudentProgressUcDef,
    GetStreamStepUcDef,
  ],
  data: v.object({
    ...ProgramStepData.entries,
    closedElsewhere: v.optional(
      v.pipe(
        v.object({ streamTitle: StreamTitle }),
        v.description(
          'Занятие в другом потоке закрыто началом или возвратом этого занятия: название того потока для строки «Занятие в потоке … завершено»',
        ),
      ),
    ),
  }),
  actions: {
    complete: {
      label: '✅ Выполнено',
      description:
        'Отмечает текущий шаг выполненным: следующий шаг того же урока в занятии или итог урока, проекта, программы.',
      hint: 'Отметить шаг выполненным',
      uc: CompleteStepUcDef,
      to: (): readonly AnyScreenDef[] => [
        StudyStepScreenDef,
        StepDoneScreenDef,
      ],
    },
    // Остаётся на своём же адресе: в графе это петля — экран перечитывается.
    begin: {
      label: '▶️ Начать занятие',
      description:
        'Открывает занятие и остаётся на том же шаге: после него доступно «Выполнено».',
      hint: 'Начать занятие, чтобы отмечать шаги',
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
    toCurrent: {
      label: '▶️ К текущему шагу',
      description: 'Текущий шаг студента по дереву прогресса — в занятии.',
      hint: 'Продолжить с шага, на котором остановился',
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    toStudy: {
      label: '🎓 Моя учёба',
      description: 'Хаб учёбы своей записи.',
      hint: 'К учёбе: занятие, программа и прогресс',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
  },
  catches: [
    StudentErrors.STUDY_CLOSED,
    StudentErrors.STEP_NOT_CURRENT,
    StudentErrors.SESSION_REQUIRED,
    StudentErrors.SESSION_NOT_OPEN,
  ],
  notes: {
    pauseEnded: {
      label: PAUSE_TEXTS.ended,
      description: 'Начатое занятие кончило паузу: заметка над шагом.',
    },
  },
  examples: {
    inSession: {
      label: 'Текущий шаг, занятие идёт',
      description:
        'Живая запись и текущий шаг дерева, занятие идёт: статус, полоса урока, тело с разметкой, «Выполнено» и «Завершить занятие».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_CONTRACT,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Контракт модуля',
          place: STEP_PLACE_LAST,
          body: CONTRACT_BODY,
          status: 'current',
          lessonProgress: { completed: 1, total: 2 },
          completion: { studentId: STUDENT_RECORD, sessionOpen: true },
        },
      },
    },
    noSession: {
      label: 'Текущий шаг, занятия нет',
      description:
        'Живая запись и текущий шаг дерева, занятие не начато (закрылось по таймеру): тело читается, «Выполнено» нет — есть «Начать занятие».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_CONTRACT,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Контракт модуля',
          place: STEP_PLACE_LAST,
          body: CONTRACT_BODY,
          status: 'current',
          lessonProgress: { completed: 1, total: 2 },
          completion: { studentId: STUDENT_RECORD, sessionOpen: false },
        },
      },
    },
    pausedNoSession: {
      label: 'Текущий шаг на паузе',
      description:
        'Студент на паузе по 30 дек., занятие не начато: строка — начатое занятие кончит паузу; есть «Начать занятие».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_CONTRACT,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Контракт модуля',
          place: STEP_PLACE_LAST,
          body: CONTRACT_BODY,
          status: 'current',
          lessonProgress: { completed: 1, total: 2 },
          completion: {
            studentId: STUDENT_RECORD,
            sessionOpen: false,
            pauseLastDay: '2026-12-30',
          },
        },
      },
    },
    notCurrent: {
      label: 'Шаг уже пройден',
      description:
        'Устаревшая кнопка или повтор отметки: шаг пройден, текущий — другой; только «К текущему шагу».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_LAYERS,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: STEP_TITLE,
          place: STEP_PLACE,
          body: {
            kind: 'text',
            text: 'Слои приложения разделяют ответственность: домен не знает UI, UI не знает хранилища.',
          },
          status: 'completed',
          lessonProgress: { completed: 1, total: 2 },
        },
        currentStep: {
          projectId: PROJECT_INTRO,
          lessonId: LESSON_MODULES,
          stepId: STEP_CONTRACT,
        },
      },
    },
    finished: {
      label: 'Программа пройдена',
      description:
        'Все шаги пройдены (повтор отметки последнего шага): статус «Пройден», только «Моя учёба».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_CONTRACT,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Контракт модуля',
          place: STEP_PLACE_LAST,
          body: CONTRACT_BODY,
          status: 'completed',
          lessonProgress: { completed: 2, total: 2 },
        },
      },
    },
    afterSwitch: {
      label: 'После автосмены занятия',
      description:
        'Начало занятия закрыло занятие в другом потоке: над карточкой строка «Занятие в потоке … завершено».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_CONTRACT,
        closedStreamId: '00000000-0000-4000-8000-0000000b0002',
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Контракт модуля',
          place: STEP_PLACE_LAST,
          body: CONTRACT_BODY,
          status: 'current',
          lessonProgress: { completed: 1, total: 2 },
          completion: { studentId: STUDENT_RECORD, sessionOpen: true },
        },
        closedElsewhere: { streamTitle: 'Основы JavaScript — лето' },
      },
    },
    missing: {
      label: 'Шага нет',
      description:
        'Шага нет в снимке потока или читает гость — данных карточки нет, только «Моя учёба».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_CONTRACT,
      },
      data: {},
    },
  },
});
