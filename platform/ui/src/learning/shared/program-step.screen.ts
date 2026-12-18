import {
  GetStreamStepUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudyHubScreenDef } from '../my-study/study-hub.screen';
import { ProgramStepData } from './program-data';
import {
  LESSON_CRUMB,
  LESSON_MODULES,
  PROGRAM_STREAM,
  PROJECT_CRUMB,
  PROJECT_INTRO,
  STEP_CONTRACT,
  STEP_EMPTY,
  STEP_FILE,
  STEP_LAYERS,
  STEP_PLACE,
  STEP_PLACE_LAST,
  STEP_REMOVED,
  STEP_TITLE,
  STEP_UNITS,
  STUDENT_RECORD,
} from './program-examples';
import { ProgramLessonScreenDef } from './program-lesson.screen';
import { StreamProgramScreenDef } from './stream-program.screen';

/**
 * Карточка шага программы — только материал: крошки, место в уроке, статус с
 * полосой урока и тело; листание и «К уроку» есть всегда, на текущем шаге —
 * так же, как на любом. Занятие и отметка шага — в «Моей учёбе» (`studyStep`),
 * отсюда в занятие не ведут (P2 ручной проверки 0.10.0). Состояние выбирают
 * аудитория, запись и дерево; обрезка тела — в представлении (CH-01).
 */
export const ProgramStepScreenDef = ScreenDef.define({
  name: 'programStep',
  label: 'Шаг программы',
  description:
    'Шаг программы для чтения: крошки до урока, место шага в уроке, листание шагов и тело — текст, код или файл, а студенту — статус и полоса урока. Данные — `contentSnapshot` из `GetStreamUcDef`, прогресс — `GetStudentProgressUcDef`, тело — `GetStreamStepUcDef` (только ментору и студенту на доступном шаге); аудитория — `canManage` и запись `GetStudentInStreamUcDef`. Состояние карточки выбирает аудитория и запись: ментор потока — тело без статуса; студент с записью в потоке — шаг закрыт деревом или не из снимка → данных нет; шаг пройден → статус «Пройден» и полоса урока; шаг текущий и запись жива → статус «В процессе» и полоса; текущий шаг другой и запись жива → «К текущему шагу»; запись закрыта → только чтение; гость и посторонний — данных нет. Кнопки: «Пред. шаг» и «След. шаг» по месту и «К уроку» — всем, у кого есть шаг, на текущем шаге так же; о занятии кнопок нет — его начинают и ведут в «Моей учёбе» (`studyHub`, `studyStep`); законченное («программа пройдена», «запись закрыта», «остановился») — ещё «Моя учёба»; «К программе» — только когда шага нет.',
  hint: 'Шаг урока: его тело, место в уроке и соседние шаги',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    projectId: F.uuid('проекта'),
    lessonId: F.uuid('урока'),
    stepId: F.uuid('шага'),
  }),
  reads: [
    GetStreamUcDef,
    GetStudentInStreamUcDef,
    GetStudentProgressUcDef,
    GetStreamStepUcDef,
  ],
  data: ProgramStepData,
  actions: {
    prev: {
      label: '◀️ Пред. шаг',
      description: 'Предыдущий шаг урока.',
      hint: 'Соседний шаг урока — экран остаётся тем же',
      to: (): readonly AnyScreenDef[] => [ProgramStepScreenDef],
    },
    next: {
      label: 'След. шаг ▶️',
      description: 'Следующий открытый шаг урока.',
      hint: 'Соседний шаг урока — экран остаётся тем же',
      to: (): readonly AnyScreenDef[] => [ProgramStepScreenDef],
    },
    toCurrent: {
      label: '▶️ К текущему шагу',
      description:
        'Текущий шаг студента по дереву прогресса — карточка шага программы, с которого он продолжит.',
      hint: 'Продолжить с шага, на котором остановился',
      to: (): readonly AnyScreenDef[] => [ProgramStepScreenDef],
    },
    toLesson: {
      label: '📖 К уроку',
      description: 'Урок шага — шаги урока со статусами.',
      hint: 'К шагам этого урока',
      to: (): readonly AnyScreenDef[] => [ProgramLessonScreenDef],
    },
    toStudy: {
      label: '🎓 Моя учёба',
      description: 'Хаб учёбы своей записи.',
      hint: 'К учёбе: занятие, программа и прогресс',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    toProgram: {
      label: '📖 К программе',
      description: 'Программа модуля — проекты потока списком.',
      hint: 'К списку проектов модуля',
      to: (): readonly AnyScreenDef[] => [StreamProgramScreenDef],
    },
  },
  examples: {
    mentor: {
      label: 'Ментор потока: короткий текст',
      description:
        'Права управления: тело шага приходит из снимка потока, статусов нет.',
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
        },
      },
    },
    student: {
      label: 'Студент потока: текущий шаг',
      description:
        'Живая запись и текущий шаг дерева: статус, полоса урока, тело с разметкой, листание и «К уроку» — как на любом шаге; занятие идёт или нет, о нём карточка не пишет.',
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
          body: {
            kind: 'text',
            text: '# Контракт модуля\n\nМодуль отдаёт наружу **только** то, что объявлено в `contract.ts`. Всё остальное — внутреннее дело модуля.',
          },
          status: 'current',
          lessonProgress: { completed: 1, total: 2 },
          completion: { studentId: STUDENT_RECORD, sessionOpen: true },
        },
      },
    },
    completed: {
      label: 'Студент потока: пройденный шаг',
      description:
        'Живая запись вне текущего шага: шаг пройден, видна полоса урока и шаг «К текущему шагу».',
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
      label: 'Студент потока: программа пройдена',
      description:
        'Все шаги пройдены: статус «Пройден», кнопок прохождения и «К текущему шагу» нет.',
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
          body: {
            kind: 'text',
            text: 'Модуль отдаёт наружу только то, что объявлено в контракте.',
          },
          status: 'completed',
          lessonProgress: { completed: 2, total: 2 },
        },
      },
    },
    closed: {
      label: 'Студент потока: запись закрыта',
      description:
        'Запись закрыта (студент ушёл): статус и полоса есть, входа в занятие и «К текущему шагу» нет.',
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
      },
    },
    stopped: {
      label: 'Студент потока: закрытая запись на текущем шаге',
      description:
        'Запись закрыта, а шаг остался текущим: статус «в процессе» с признаком «📍 Остановился здесь», полоса урока есть, входа в занятие и «К текущему шагу» нет.',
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
          body: {
            kind: 'text',
            text: '# Контракт модуля\n\nМодуль отдаёт наружу **только** то, что объявлено в `contract.ts`. Всё остальное — внутреннее дело модуля.',
          },
          status: 'current',
          stopped: true,
          lessonProgress: { completed: 1, total: 2 },
        },
      },
    },
    code: {
      label: 'Шаг с кодом',
      description: 'Вид шага `code`: тело — блок кода с языком подсветки.',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_UNITS,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Единицы выноса',
          place: { position: { index: 0, total: 1 } },
          body: {
            kind: 'code',
            code: "import { DomainError } from 'dmg-core';\n\nexport const STEP_ERRORS = {\n  NOT_FOUND: new DomainError('STEP_NOT_FOUND', 'Шаг не найден'),\n};",
            language: 'ts',
          },
        },
      },
    },
    file: {
      label: 'Шаг-файл',
      description:
        'Вид шага `file`: тело шага — только имя файла, содержимое живёт на платформе.',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_FILE,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Макет урока',
          place: STEP_PLACE_LAST,
          body: { kind: 'file', fileName: 'макет-урока.pdf' },
        },
      },
    },
    emptyBody: {
      label: 'Пустое тело',
      description:
        'У шага нет содержимого: текст пуст, крошки и листание остаются.',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_EMPTY,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Шаг без тела',
          place: { position: { index: 0, total: 1 } },
          body: { kind: 'text', text: '' },
        },
      },
    },
    longText: {
      label: 'Длинный текст',
      description:
        'Худший случай длины: тело в 10000 знаков — представление обрезает его по лимиту и дописывает пометку.',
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
          status: 'completed',
          lessonProgress: { completed: 1, total: 2 },
          body: {
            kind: 'text',
            text: `${'Слой знает только свой контракт и не знает соседа. '.repeat(300)}`.slice(
              0,
              10_000,
            ),
          },
        },
      },
    },
    longCode: {
      label: 'Длинный код',
      description:
        'Худший случай кода: 10000 знаков — представление обрезает код, закрывает блок и ставит пометку после него.',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_UNITS,
      },
      data: {
        step: {
          crumbs: [PROJECT_CRUMB, LESSON_CRUMB],
          title: 'Единицы выноса',
          place: { position: { index: 0, total: 1 } },
          status: 'completed',
          lessonProgress: { completed: 1, total: 2 },
          body: {
            kind: 'code',
            code: `${'function step(value) {\n  return value + 1;\n}\n'.repeat(300)}`.slice(
              0,
              10_000,
            ),
            language: 'ts',
          },
        },
      },
    },
    longLines: {
      label: 'Длинный текст из строк',
      description:
        'Много коротких строк: перевод строки — тоже знак тела, за лимитом не пишется ни строк, ни пустых строк — сразу пометка.',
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
          status: 'completed',
          lessonProgress: { completed: 1, total: 2 },
          body: {
            kind: 'text',
            text: Array.from(
              { length: 2000 },
              (_, index) => `Строка ${index + 1}`,
            ).join('\n'),
          },
        },
      },
    },
    missing: {
      label: 'Шага нет',
      description:
        'Шага нет в снимке потока или он закрыт студенту — данных карточки нет; у студента остаётся «К текущему шагу».',
      params: {
        streamId: PROGRAM_STREAM,
        projectId: PROJECT_INTRO,
        lessonId: LESSON_MODULES,
        stepId: STEP_REMOVED,
      },
      data: {
        currentStep: {
          projectId: PROJECT_INTRO,
          lessonId: LESSON_MODULES,
          stepId: STEP_CONTRACT,
        },
      },
    },
  },
});
