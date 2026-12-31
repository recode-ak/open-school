import { ListRoundsUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  EndSessionUcDef,
  GetStudentProgressUcDef,
  ListOwnStudentsUcDef,
  ReturnSessionUcDef,
  StartSessionUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { ReviewRoundsScreenDef } from '../../peer-review/write-round-reviews/review-rounds.screen';
import { StreamCatalogScreenDef } from '../../streams/browse-streams/stream-catalog.screen';
import { StreamCardScreenDef } from '../../streams/view-stream/stream-card.screen';
import { PAUSE_TEXTS } from '../shared/pause-data';
import {
  ProgramCurrentStep,
  ProgramSession,
  ProgramStepProgress,
} from '../shared/program-data';
import { StreamProgramScreenDef } from '../shared/stream-program.screen';
import { StudyProgressScreenDef } from '../shared/study-progress.screen';
import { StudyLeft, StudyRecordState } from '../shared/study-record-state';
import { StudyStepScreenDef } from '../shared/study-step.screen';
import { PauseTermScreenDef } from '../take-pause/pause-term.screen';

/** Выбранная запись хаба: поток, состояние, прогресс модуля и текущий шаг. */
const StudyRecord = v.pipe(
  v.object({
    streamId: v.pipe(
      F.uuid('потока записи'),
      v.description('Поток записи — адрес программы модуля и карточки потока'),
    ),
    studentId: v.pipe(
      F.uuid('записи студента'),
      v.description('Запись студента — вход действий занятия'),
    ),
    title: v.optional(
      v.pipe(
        v.string(),
        v.description('Название потока; нет — потока в ответе не нашлось'),
      ),
    ),
    state: StudyRecordState,
    left: v.optional(StudyLeft),
    waitingSince: v.optional(
      F.timestamp(
        'с какого момента запись ждёт ментора: заявка — подача, итог — конец программы, ушедший — ждущая просьба вернуться; нет — без даты',
      ),
    ),
    streamEnded: v.pipe(
      v.boolean(),
      v.description(
        'Поток закрыт (завершён или в архиве), а итог записи уже есть',
      ),
    ),
    module: v.optional(
      v.pipe(
        ProgramStepProgress,
        v.description('Прогресс по шагам модуля; нет — прогресс не прочитан'),
      ),
    ),
    currentStep: v.optional(
      v.pipe(
        ProgramCurrentStep,
        v.description(
          'Текущий шаг учащегося; нет — учиться некуда или запись закрыта',
        ),
      ),
    ),
    session: v.optional(
      v.pipe(
        ProgramSession,
        v.description(
          'Занятие записи; есть только у живой записи со шагом, у прочих блока нет',
        ),
      ),
    ),
    pause: v.optional(
      v.pipe(
        v.object({
          offer: v.pipe(
            v.picklist(['new', 'extend', 'none']),
            v.description(
              'Что можно сейчас: взять паузу, продлить идущую или кончившуюся сегодня, или ничего',
            ),
          ),
          lastDay: v.optional(
            v.pipe(
              v.string(),
              v.description(
                'Последний день идущей паузы — ГГГГ-ММ-ДД дня школы; не на паузе — нет',
              ),
            ),
          ),
          studied: v.optional(
            v.pipe(
              v.string(),
              v.description(
                'Последний день паузы, которую сегодня кончило занятие, — ГГГГ-ММ-ДД; абзац «закончилась занятием, можно продлить»',
              ),
            ),
          ),
          usedUp: v.optional(
            v.pipe(
              v.number(),
              v.integer(),
              v.description(
                'Паузы в потоке брались до конца: сколько дней паузы было можно — строка «не осталось»',
              ),
            ),
          ),
        }),
        v.description('Пауза учащегося; есть только у записи со шагом'),
      ),
    ),
  }),
  v.description('Запись, которую показывает хаб'),
);

/** Строка списка записей: поток, готовая подпись кнопки и состояние. */
const StudyRecordRow = v.pipe(
  v.object({
    streamId: v.pipe(F.uuid('потока строки списка')),
    label: v.pipe(
      v.string(),
      v.description(
        'Готовая подпись кнопки строки: значок, название потока и подпись статуса, всего до 44 знаков',
      ),
    ),
    state: StudyRecordState,
  }),
  v.description('Строка списка записей человека'),
);

/**
 * Хаб учёбы «🎓 Моя учёба»: вход в учёбу человека — одна запись, список
 * записей или «записей нет». Что именно показать, решает правило из
 * `description`; записи — ответ `listOwnStudents` как есть.
 */
export const StudyHubScreenDef = ScreenDef.define({
  name: 'studyHub',
  label: '🎓 Моя учёба',
  description:
    'Хаб учёбы: что человек делает в своих записях. Запись выбирает правило по порядку: `all` — список всех потоков, где человек был студентом, ушедшие тоже, и в ответе они уже идут живой первой, затем свежие сверху; `streamId` из его записей — эта запись; живая запись одна — она открывается сразу, без списка; живых две и больше — список; запись одна — она; записей несколько и живой нет — список; записей нет — «записей нет» и «📚 Потоки». Одна строка на поток: повторная запись того же потока в списке не появляется второй строкой. Состояние записи: учится — есть текущий шаг; программа пройдена, итога нет — ждёт итог ментора; итог — «пройден» / «пройден, но не освоен» / «не пройден»; к итогу добавляется «поток завершён», когда поток закрыт; ушёл — покинул учёбу сам или перестал учиться, у прежней записи без признака — учёба закончилась. Ждущему ментора — с какого дня ждёт, днём в зоне человека без года: заявка — с даты подачи, программа пройдена — с конца программы и что бот напомнит ментору через 3 дня, ушедший с ждущей просьбой вернуться — строка просьбы с её датой. Занятие: блок занятия есть только у живой записи со шагом; идёт — есть открытое занятие, и тогда «Продолжить занятие» и «Завершить занятие»; занятия нет — «Начать занятие»; окно возврата — последнее занятие закрыто по таймеру и срок возврата не истёк, — ещё «Вернуть занятие»; восстановленное занятие «последним» не считается. Пауза — у записи со шагом, по чтению `getStudentProgress` (`pause.offer`): взять можно — «⏸ Пауза», на паузе — «⏸ Продлить паузу», «Учёба: на паузе по …» и строка «вернёшься раньше»; в день после паузы — «⏸ Продлить паузу»; паузу сегодня кончило занятие — она же и абзац «закончилась занятием, сегодня можно продлить»; паузы в потоке не осталось — строка вместо кнопки; начало или возврат занятия, кончившие паузу, — заметка над шагом. У остальных состояний — чтение: программа модуля и карточка потока. «🗂 Мои потоки» — когда потоков больше одного. «✍️ Написать отзывы» — когда открыт круг отзывов о его учёбе: дверь не зависит от выбранной записи и режима; сервис отзывов не ответил — двери нет, а под текстом строка об этом.',
  hint: 'Твоя учёба: текущий шаг, программа модуля и твои потоки',
  params: v.strictObject({
    streamId: v.optional(
      v.pipe(
        F.uuid('потока записи'),
        v.description(
          'Показать запись этого потока из списка; нет — правило выбора записи',
        ),
      ),
    ),
    all: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          'Показать список всех потоков человека; нет — правило выбора записи',
        ),
      ),
    ),
  }),
  reads: [ListOwnStudentsUcDef, GetStudentProgressUcDef, ListRoundsUcDef],
  data: v.object({
    record: v.optional(
      v.pipe(StudyRecord, v.description('Выбранная запись — режим записи')),
    ),
    records: v.optional(
      v.pipe(
        v.array(StudyRecordRow),
        v.description(
          'Строки списка записей — режим списка; пусто — записей нет',
        ),
      ),
    ),
    hasMany: v.pipe(
      v.boolean(),
      v.description(
        'Потоков у человека больше одного — доступна «🗂 Мои потоки»',
      ),
    ),
    hasReviews: v.pipe(
      v.boolean(),
      v.description(
        'Открыт круг отзывов о его учёбе — доступна «✍️ Написать отзывы»',
      ),
    ),
    reviewsSilent: silentFlag('открыты ли отзывы'),
  }),
  actions: {
    startSession: {
      label: '▶️ Начать занятие',
      description: 'Открывает занятие и текущий шаг учащегося.',
      hint: 'Начать занятие и открыть текущий шаг',
      uc: StartSessionUcDef,
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    resumeSession: {
      label: '▶️ Продолжить занятие',
      description:
        'Продолжает занятие — идущее или начатое без шагов: текущий шаг учащегося.',
      hint: 'Продолжить занятие с текущего шага',
      uc: StartSessionUcDef,
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    endSession: {
      label: '⏹ Завершить занятие',
      description: 'Закрывает идущее занятие; итог — в хабе.',
      hint: 'Закончить занятие, время перестанет идти',
      uc: EndSessionUcDef,
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    returnSession: {
      label: '↩️ Вернуть занятие',
      description:
        'Возвращает закрытое по таймеру занятие, пока не прошёл срок возврата.',
      hint: 'Занятие закрылось само, а ты занимался — вернуть его',
      uc: ReturnSessionUcDef,
      to: (): readonly AnyScreenDef[] => [StudyStepScreenDef],
    },
    toProgram: {
      label: '📖 Программа модуля',
      description: 'Программа модуля потока: проекты, уроки и шаги.',
      hint: 'Посмотреть, что ещё предстоит пройти',
      to: (): readonly AnyScreenDef[] => [StreamProgramScreenDef],
    },
    toProgress: {
      label: '📊 Мой прогресс',
      description:
        'Прогресс этой записи: шаги, проекты, текущий этап и темп. Есть у записи любого состояния.',
      hint: 'Сколько пройдено и как идёт учёба',
      to: (): readonly AnyScreenDef[] => [StudyProgressScreenDef],
    },
    pause: {
      label: '⏸ Пауза',
      description:
        'Экран срока паузы записи — когда паузу можно взять: учится, поток идёт, итога не ждёт, занятие не идёт, остаток есть.',
      hint: 'Скажи, что какое-то время учиться не сможешь, — пока пауза идёт, не напишем, что учёба стоит',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    extendPause: {
      label: '⏸ Продлить паузу',
      description:
        'Экран срока паузы видом продления — пока пауза идёт, в день после неё или в день, когда её кончило занятие, и остаток есть.',
      hint: 'Пауза нужна дольше — продли её',
      to: (): readonly AnyScreenDef[] => [PauseTermScreenDef],
    },
    toStream: {
      label: '📋 Поток',
      description:
        'Карточка потока своей записи — когда учёба кончилась (программа пройдена, итог, ушёл); у итога там «Что дальше?». Учащемуся — через «Мой прогресс».',
      hint: 'Карточка потока: что дальше, участники и отзывы',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    writeReviews: {
      label: '✍️ Написать отзывы',
      description:
        'Хаб отзывов: открытые окна, где человек пишет отзывы ментору и одногруппникам.',
      hint: 'Открыто окно отзывов — расскажи о менторе и одногруппниках',
      to: (): readonly AnyScreenDef[] => [ReviewRoundsScreenDef],
    },
    toAll: {
      label: '🗂 Мои потоки',
      description: 'Список всех записей человека, включая закрытые.',
      hint: 'Посмотреть остальные свои потоки',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    toStreams: {
      label: '📚 Потоки',
      description: 'Каталог потоков школы — записи ещё нет.',
      hint: 'Выбрать поток и записаться на него',
      to: (): readonly AnyScreenDef[] => [StreamCatalogScreenDef],
    },
    open: {
      label: 'Открыть поток',
      description: 'Открывает запись потока из строки списка.',
      hint: 'Выбери поток — увидишь свою запись в нём',
      input: v.object({ streamId: F.uuid('потока из строки списка') }),
      row: { list: 'records', key: 'streamId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню и выбрать другой раздел',
    },
  },
  catches: [
    StudentErrors.STUDY_CLOSED,
    StudentErrors.SESSION_NOT_OPEN,
    StudentErrors.NOTHING_TO_RETURN,
    StudentErrors.RETURN_EXPIRED,
    StudentErrors.SESSION_SUPERSEDED,
  ],
  notes: {
    pauseEnded: {
      label: PAUSE_TEXTS.ended,
      description:
        'Начало или возврат занятия кончили паузу: заметка над шагом занятия.',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    sessionNone: {
      label: 'Занятия нет',
      description:
        'Живая запись, занятие не начато: «Начать занятие» ведёт на текущий шаг.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {},
          pause: { offer: 'new' },
        },
        hasMany: true,
        hasReviews: false,
      },
    },
    sessionOpen: {
      label: 'Занятие идёт',
      description:
        'Открытое занятие: «Продолжить» и «Завершить», время начала по зоне человека.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {
            open: {
              startedAt: Date.UTC(2026, 11, 5, 14, 40),
              lastActionAt: Date.UTC(2026, 11, 5, 15, 10),
              idleMinutes: 60,
            },
          },
          pause: { offer: 'none' },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    sessionTimedOut: {
      label: 'Занятие закрыто по таймеру',
      description:
        'Прошлое занятие закрыто по бездействию, срок возврата не истёк: «Начать занятие» и «Вернуть занятие».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {
            last: {
              startedAt: Date.UTC(2026, 11, 5, 12, 15),
              endedAt: Date.UTC(2026, 11, 5, 13, 40),
              closedBy: 'timeout',
              returned: false,
              durationMinutes: 85,
              steps: 4,
              idleMinutes: 60,
            },
            returnableUntil: Date.UTC(2026, 11, 5, 17, 40),
          },
          pause: { offer: 'new' },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    sessionLast: {
      label: 'Последнее занятие закрыто',
      description:
        'Прошлое занятие закрыто самим студентом: строка «Последнее занятие» с итогом, возврата нет.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {
            last: {
              startedAt: Date.UTC(2026, 11, 4, 9, 0),
              endedAt: Date.UTC(2026, 11, 4, 10, 25),
              closedBy: 'self',
              returned: false,
              durationMinutes: 85,
              steps: 4,
              idleMinutes: 60,
            },
          },
          pause: { offer: 'new' },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    sessionReconstructed: {
      label: 'Занятие восстановлено',
      description:
        'Последнее занятие восстановлено по отметкам шагов: «последним» не показывается, как при пустом блоке.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {
            last: {
              startedAt: Date.UTC(2026, 10, 20, 9, 0),
              endedAt: Date.UTC(2026, 10, 20, 10, 0),
              closedBy: 'reconstructed',
              returned: false,
              durationMinutes: 60,
              steps: 3,
              idleMinutes: 60,
            },
          },
          pause: { offer: 'new' },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    paused: {
      label: 'На паузе',
      description:
        'Учащийся на паузе по 30 дек.: «Учёба: на паузе», строка «вернёшься раньше» у кнопок и «⏸ Продлить паузу».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {
            last: {
              startedAt: Date.UTC(2026, 11, 4, 9, 0),
              endedAt: Date.UTC(2026, 11, 4, 10, 25),
              closedBy: 'self',
              returned: false,
              durationMinutes: 85,
              steps: 4,
              idleMinutes: 60,
            },
          },
          pause: { offer: 'extend', lastDay: '2026-12-30' },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    pauseStudied: {
      label: 'Паузу кончило занятие',
      description:
        'Пауза по 30 дек. кончилась занятием сегодня, занятие завершено: «Учёба: учишься», абзац «закончилась занятием — сегодня можно продлить» и «⏸ Продлить паузу».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {
            last: {
              startedAt: Date.UTC(2026, 11, 19, 9, 0),
              endedAt: Date.UTC(2026, 11, 19, 10, 25),
              closedBy: 'self',
              returned: false,
              durationMinutes: 85,
              steps: 4,
              idleMinutes: 60,
            },
          },
          pause: { offer: 'extend', studied: '2026-12-30' },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    noPauseLeft: {
      label: 'Паузы не осталось',
      description:
        'Паузы в потоке брались до конца: кнопки «⏸ Пауза» нет, на её месте строка «не осталось».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {},
          pause: { offer: 'none', usedUp: 30 },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    waiting: {
      label: 'Ждёт старта потока',
      description:
        'Зачислен, поток ещё не запущен: занятия нет и начать его нельзя; программа и поток (дата старта) доступны.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'waiting',
          streamEnded: false,
          module: { completed: 0, total: 5 },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    programDone: {
      label: 'Программа пройдена',
      description:
        'Все шаги модуля пройдены, итог ставит ментор: продолжать нечего, программа и поток доступны.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'programDone',
          waitingSince: Date.UTC(2026, 11, 16, 6),
          streamEnded: false,
          module: { completed: 5, total: 5 },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    advanced: {
      label: 'Модуль пройден',
      description:
        'Итог «пройден», поток ещё идёт: ни продолжать, ни начинать нечего.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'advanced',
          streamEnded: false,
          module: { completed: 5, total: 5 },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    notAdvanced: {
      label: 'Модуль пройден, но не освоен',
      description:
        'Запись открыта адресом среди нескольких: итог «пройден, но не освоен», 4 шага из 5.',
      params: { streamId: '00000000-0000-4000-8000-0000000b0002' },
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1002',
          streamId: '00000000-0000-4000-8000-0000000b0002',
          title: 'Основы JavaScript — лето',
          state: 'notAdvanced',
          streamEnded: false,
          module: { completed: 4, total: 5 },
        },
        hasMany: true,
        hasReviews: false,
      },
    },
    unfinished: {
      label: 'Модуль не пройден',
      description:
        'Запись открыта адресом среди нескольких: итог «не пройден», 2 шага из 5.',
      params: { streamId: '00000000-0000-4000-8000-0000000b0002' },
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1002',
          streamId: '00000000-0000-4000-8000-0000000b0002',
          title: 'Основы JavaScript — лето',
          state: 'unfinished',
          streamEnded: false,
          module: { completed: 2, total: 5 },
        },
        hasMany: true,
        hasReviews: false,
      },
    },
    streamEnded: {
      label: 'Поток завершён',
      description:
        'Итог «пройден», а поток уже завершён: к состоянию добавляется «поток завершён».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'advanced',
          streamEnded: true,
          module: { completed: 5, total: 5 },
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    left: {
      label: 'Покинул учёбу',
      description:
        'Запись «ушёл» открыта адресом из списка, человек покинул учёбу сам: ни продолжать, ни начинать нечего, программа и поток читаются.',
      params: { streamId: '00000000-0000-4000-8000-0000000b0002' },
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1002',
          streamId: '00000000-0000-4000-8000-0000000b0002',
          title: 'Основы JavaScript — лето',
          state: 'left',
          left: 'self',
          streamEnded: false,
          module: { completed: 1, total: 5 },
        },
        hasMany: true,
        hasReviews: false,
      },
    },
    leftStopped: {
      label: 'Перестал учиться в потоке',
      description:
        'Запись «ушёл»: учёбу закончила платформа или прежняя запись ментора — «перестал учиться», остальное как у `left`.',
      params: { streamId: '00000000-0000-4000-8000-0000000b0002' },
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1002',
          streamId: '00000000-0000-4000-8000-0000000b0002',
          title: 'Основы JavaScript — лето',
          state: 'left',
          left: 'stopped',
          streamEnded: false,
          module: { completed: 1, total: 5 },
        },
        hasMany: true,
        hasReviews: false,
      },
    },
    requested: {
      label: 'Заявка ждёт решения',
      description:
        'Заявка в идущий поток подана 15 дек., ментор ещё не решил: дата подачи в строке «Учёба».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'requested',
          waitingSince: Date.UTC(2026, 11, 15, 6),
          streamEnded: false,
        },
        hasMany: false,
        hasReviews: false,
      },
    },
    leftAsking: {
      label: 'Ушёл и просится обратно',
      description:
        'Покинул учёбу сам и 15 дек. попросился обратно: под строкой «Учёба» — строка просьбы с датой.',
      params: { streamId: '00000000-0000-4000-8000-0000000b0002' },
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1002',
          streamId: '00000000-0000-4000-8000-0000000b0002',
          title: 'Основы JavaScript — лето',
          state: 'left',
          left: 'self',
          waitingSince: Date.UTC(2026, 11, 15, 6),
          streamEnded: false,
          module: { completed: 1, total: 5 },
        },
        hasMany: true,
        hasReviews: false,
      },
    },
    twoLive: {
      label: 'Две живые записи',
      description:
        'Человек учится в двух потоках, адрес пуст: список из двух строк, запись выбирается кнопкой.',
      params: {},
      data: {
        records: [
          {
            streamId: '00000000-0000-4000-8000-0000000b0001',
            label: '▶️ Fullstack JavaScript — осень · Учится',
            state: 'studying',
          },
          {
            streamId: '00000000-0000-4000-8000-0000000b0002',
            label: '▶️ Основы JavaScript — лето · Учится',
            state: 'studying',
          },
        ],
        hasMany: true,
        hasReviews: false,
      },
    },
    all: {
      label: 'Вся учёба',
      description:
        'Список записей в порядке ответа домена: учится, пройден, не пройден, покинул учёбу.',
      params: { all: true },
      data: {
        records: [
          {
            streamId: '00000000-0000-4000-8000-0000000b0001',
            label: '▶️ Fullstack JavaScript — осень · Учится',
            state: 'studying',
          },
          {
            streamId: '00000000-0000-4000-8000-0000000b0002',
            label: '✅ Основы JavaScript — лето · Пройден',
            state: 'advanced',
          },
          {
            streamId: '00000000-0000-4000-8000-0000000b0003',
            label: '❌ React и SPA — весна · Не пройден',
            state: 'unfinished',
          },
          {
            streamId: '00000000-0000-4000-8000-0000000b0004',
            label: '🚪 Node.js — зима · Покинул учёбу',
            state: 'left',
          },
        ],
        hasMany: true,
        hasReviews: false,
      },
    },
    withReviews: {
      label: 'Открыто окно отзывов',
      description:
        'Живая запись и открытое окно отзывов с адресатами: ещё «Написать отзывы» — вход в хаб отзывов.',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {},
          pause: { offer: 'new' },
        },
        hasMany: false,
        hasReviews: true,
      },
    },
    reviewsSilent: {
      label: 'Отзывы не получены',
      description:
        'Сервис отзывов не ответил: запись и её кнопки на месте, двери «Написать отзывы» нет, под текстом — «Отзывы: [данные не получены]».',
      params: {},
      data: {
        record: {
          studentId: '00000000-0000-4000-8000-0000000e1001',
          streamId: '00000000-0000-4000-8000-0000000b0001',
          title: 'Fullstack JavaScript — осень',
          state: 'studying',
          streamEnded: false,
          module: { completed: 3, total: 5 },
          currentStep: {
            projectId: '00000000-0000-4000-8000-000000f10001',
            lessonId: '00000000-0000-4000-8000-000000f20002',
            stepId: '00000000-0000-4000-8000-000000f30004',
          },
          session: {},
          pause: { offer: 'new' },
        },
        hasMany: false,
        hasReviews: false,
        reviewsSilent: true,
      },
    },
    empty: {
      label: 'Записей нет',
      description:
        'Человек ещё никуда не записан: ни записи, ни списка, только каталог потоков.',
      params: {},
      data: { hasMany: false, hasReviews: false },
    },
  },
});
