import {
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudentOutcomeScreenDef } from '../../mentoring/set-student-outcome/student-outcome.screen';
import { StudentHistoryScreenDef } from '../../mentoring/view-student-history/student-history.screen';
import { StreamCardScreenDef } from '../../streams/view-stream/stream-card.screen';
import { StudyHubScreenDef } from '../my-study/study-hub.screen';
import { ProgramStepProgress } from './program-data';
import { StudyRecordState } from './study-record-state';
import { PausesCountVo, StudyStatusFields } from './study-status-data';

/** Диапазон времени на шаг: границы в минутах и число шагов — факт, слова — у вида. */
const StepTimeBand = v.pipe(
  v.object({
    fromMinutes: F.int('Нижняя граница, минут, включительно'),
    toMinutes: v.optional(
      F.int('Верхняя граница, минут, не включительно; нет — без верхней'),
    ),
    count: v.pipe(F.int('Завершённых шагов в диапазоне'), v.minValue(0)),
  }),
  v.description('Диапазон времени на шаг и число шагов в нём'),
);

/** Поток примеров: поток хаба. */
const STREAM = '00000000-0000-4000-8000-0000000b0001';

/** Название потока примеров. */
const TITLE = 'Fullstack JavaScript — осень';

/** Имя студента в примерах ментора и гостя. */
const NAME = 'Алия Сеитова';

/** Момент записи примеров: 26.08.2026 10:00 UTC. */
const ENROLLED_AT = Date.UTC(2026, 7, 26, 10);

/** Диапазоны примера «с темпом»: четыре диапазона, шаги есть не во всех. */
const TIMED_BANDS = [
  { fromMinutes: 0, toMinutes: 1, count: 1 },
  { fromMinutes: 1, toMinutes: 5, count: 2 },
  { fromMinutes: 5, toMinutes: 15, count: 0 },
  { fromMinutes: 15, count: 0 },
];

/** Диапазоны примера «без темпа»: завершённых шагов нет — все нули. */
const EMPTY_BANDS = TIMED_BANDS.map((band) => ({ ...band, count: 0 }));

/** Прогресс «идёт учёба»: шаг 4 из 5 текущий, темп посчитан. */
const STUDYING = {
  title: TITLE,
  module: { completed: 3, total: 5 },
  projects: { completed: 0, total: 2 },
  currentProject: { title: 'Основы JavaScript', completed: 3, total: 4 },
  currentLesson: { title: 'Функции' },
  medianMinutes: 4,
  stepTimes: TIMED_BANDS,
  enrolledAt: ENROLLED_AT,
  days: 15,
  sessions: { count: 6, closed: 5, unclosed: 1 },
};

/** Прогресс «программа пройдена»: все шаги закрыты, текущих проекта и урока нет. */
const FINISHED = {
  title: TITLE,
  module: { completed: 5, total: 5 },
  projects: { completed: 2, total: 2 },
  medianMinutes: 4,
  stepTimes: TIMED_BANDS,
  enrolledAt: ENROLLED_AT,
  days: 15,
  sessions: { count: 6, closed: 5, unclosed: 1 },
};

/** Прогресс закрытой записи: ушёл на шаге 3, прогресс виден, как у живой. */
const LEFT = {
  title: TITLE,
  module: { completed: 2, total: 5 },
  projects: { completed: 0, total: 2 },
  currentProject: { title: 'Основы JavaScript', completed: 2, total: 4 },
  currentLesson: { title: 'Переменные' },
  medianMinutes: 4,
  stepTimes: TIMED_BANDS,
  enrolledAt: ENROLLED_AT,
  days: 15,
  sessions: { count: 6, closed: 5, unclosed: 1 },
};

/** Запись примеров: её id — адрес экрана. */
const RECORD = '00000000-0000-4000-8000-0000000e0001';

/**
 * «📊 Прогресс студента»: общий экран прогресса одной записи.
 * Адрес — запись студента; видят все, аудитория считается по ответам UC.
 * Раскладка прогресса одна у всех, различаются заголовок, имя и кнопки.
 */
export const StudyProgressScreenDef = ScreenDef.define({
  name: 'studyProgress',
  label: '📊 Прогресс студента',
  description:
    'Общий экран прогресса записи студента: шаги и проекты модуля, текущий проект и урок, типичное время на шаг, шаги по диапазонам времени на шаг (числа, без оценок), дата записи и дни в обучении, состояние записи, положение (без занятий — дни, с какой даты, если счёт не от последнего занятия, и «не считая паузы»; на паузе — по какой день), паузы в потоке и последнее занятие; последней строкой — кто это видит: прогресс и историю шагов видят все в школе. Адрес — запись студента; поток берётся из прогресса записи. Данные — `GetStudentProgressUcDef` (запись, модуль, проекты, карточка, признак «ждёт итога»), поток — `GetStreamUcDef`. Аудитория по ответам UC: `student` — своя запись (`GetStudentInStreamUcDef` вернул эту же запись), `mentor` — `canManage` потока записи, `guest` — все прочие (студент того же потока на чужой записи, ментор другого потока, организатор). Имя студента — `GetUsersByIdsUcDef`, только не студенту. Закрытая запись видна как живая. «📜 История шагов» — всем аудиториям (история публична); скрытые действия: «Итог» — только ментору и не выбывшему, «К учёбе» — только студенту. Записи нет — отказ домена.',
  hint: 'Как идёт учёба студента: шаги, проекты, текущий этап и темп',
  params: v.strictObject({
    studentId: F.uuid('записи студента'),
  }),
  reads: [
    GetStreamUcDef,
    GetStudentInStreamUcDef,
    GetStudentProgressUcDef,
    GetUsersByIdsUcDef,
  ],
  data: v.object({
    audience: v.pipe(
      v.picklist(['student', 'mentor', 'guest']),
      v.description(
        'Кто смотрит: студент этой записи, ментор её потока или гость',
      ),
    ),
    streamId: v.pipe(F.uuid('потока записи'), v.description('Поток записи')),
    student: v.pipe(
      v.object({
        name: v.optional(
          v.pipe(
            v.string(),
            v.description(
              'Имя студента; нет — смотрит сам студент или профиль не найден',
            ),
          ),
        ),
        state: StudyRecordState,
        signs: v.pipe(
          v.array(
            v.picklist([
              'passed',
              'not_mastered',
              'unfinished',
              'never_started',
              'left_voluntarily',
              'stopped_studying',
            ]),
          ),
          v.description(
            'Признаки исхода записи; по ним выбывшему называется причина ухода',
          ),
        ),
      }),
      v.description('Студент записи: имя, состояние и признаки исхода записи'),
    ),
    status: v.optional(
      v.pipe(
        v.object({
          kind: v.pipe(
            v.picklist([
              'onTrack',
              'idle',
              'slowPace',
              'longIdle',
              'awaitsOutcome',
              'paused',
            ]),
            v.description(
              'Положение учёбы: в темпе, без занятий, темп ниже группы, долго без занятий, ждёт итога, на паузе',
            ),
          ),
          ...StudyStatusFields.entries,
        }),
        v.description(
          'Строка положения учёбы; нет — запись не учится (итог, ушёл, ждёт старта потока)',
        ),
      ),
    ),
    pauses: v.pipe(
      v.optional(PausesCountVo),
      v.description(
        'Паузы в потоке — у любой записи, где они были, и при итоге, и у ушедшей (К-11); не было — нет',
      ),
    ),
    lastActivity: v.optional(
      v.pipe(
        v.object({
          hours: v.pipe(v.number(), v.description('Часов назад')),
        }),
        v.description(
          'Последнее занятие; нет — запись не учится или занятий ещё не было',
        ),
      ),
    ),
    progress: v.pipe(
      v.object({
        title: v.pipe(v.string(), v.description('Название потока')),
        module: v.pipe(
          ProgramStepProgress,
          v.description('Прогресс по шагам модуля'),
        ),
        projects: v.pipe(
          ProgramStepProgress,
          v.description('Сколько проектов модуля пройдено из скольких'),
        ),
        currentProject: v.optional(
          v.pipe(
            v.object({
              title: v.pipe(v.string(), v.description('Название проекта')),
              completed: v.pipe(
                v.number(),
                v.integer(),
                v.minValue(0),
                v.description('Шагов проекта пройдено'),
              ),
              total: v.pipe(
                v.number(),
                v.integer(),
                v.minValue(0),
                v.description('Шагов в проекте'),
              ),
            }),
            v.description('Текущий проект; нет — программа пройдена'),
          ),
        ),
        currentLesson: v.optional(
          v.pipe(
            v.object({
              title: v.pipe(v.string(), v.description('Название урока')),
            }),
            v.description('Текущий урок; нет — программа пройдена'),
          ),
        ),
        medianMinutes: v.optional(
          v.pipe(
            v.number(),
            v.description('Типичное время на шаг, минут; нет — шагов нет'),
          ),
        ),
        stepTimes: v.pipe(
          v.array(StepTimeBand),
          v.description('Шаги по диапазонам времени на шаг, в порядке ответа'),
        ),
        enrolledAt: v.optional(
          v.pipe(
            v.number(),
            v.description('Когда записан в поток, мс; нет — не известно'),
          ),
        ),
        days: v.optional(
          v.pipe(
            F.int('Дней в обучении'),
            v.minValue(1),
            v.description(
              'Дней в обучении по дням школы; нет — домен не посчитал',
            ),
          ),
        ),
        sessions: v.pipe(
          v.object({
            count: F.int('Занятий записи, восстановленные тоже'),
            closed: F.int(
              'Закрытых не восстановленных занятий — база счёта незакрытых',
            ),
            unclosed: F.int(
              'Из закрытых — закрытых не самим студентом: таймером или возвращённых',
            ),
          }),
          v.description(
            'Занятия записи: число, закрытые и из них незакрытые самим; закрытых нет — счёт не ведётся',
          ),
        ),
      }),
      v.description('Прогресс записи студента'),
    ),
  }),
  actions: {
    toStudy: {
      label: '⬅️ К учёбе',
      description: 'Хаб учёбы с записью этого потока; только студенту записи.',
      hint: 'Вернуться к учёбе',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    toStream: {
      label: '📋 Поток',
      description: 'Карточка потока записи.',
      hint: 'Карточка потока: что дальше, участники и отзывы',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    result: {
      label: '🎯 Итог',
      description:
        'Экран итога студента: поставить или сменить итог по модулю; только ментору потока, выбывшему не показывается.',
      hint: 'Поставить итог по модулю',
      to: (): readonly AnyScreenDef[] => [StudentOutcomeScreenDef],
    },
    history: {
      label: '📜 История шагов',
      description:
        'История шагов студента: когда выдан и пройден каждый шаг, время на шаг; публична, видна всем аудиториям.',
      hint: 'Когда и какие шаги прошёл студент',
      to: (): readonly AnyScreenDef[] => [StudentHistoryScreenDef],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню и выбрать другой раздел',
    },
  },
  primary: 'result',
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    full: {
      label: 'Идёт учёба',
      description:
        'Студент: шаг 4 из 5 текущий, проект и урок текущие, темп посчитан, дата записи.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'studying', signs: [] },
        status: { kind: 'onTrack' },
        lastActivity: { hours: 72 },
        progress: STUDYING,
      },
    },
    noCurrent: {
      label: 'Программа пройдена',
      description:
        'Студент: все шаги пройдены, ни текущего проекта, ни урока, ждёт итога.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'programDone', signs: [] },
        status: { kind: 'awaitsOutcome' },
        lastActivity: { hours: 72 },
        progress: FINISHED,
      },
    },
    noTime: {
      label: 'Шагов ещё не пройдено',
      description:
        'Студент только начал: шаг выдан, занятий не было — строки «Последнее занятие» нет; текущие проект и урок есть, медианы нет, во всех диапазонах времени ноль шагов.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'studying', signs: [] },
        status: { kind: 'onTrack' },
        progress: {
          title: TITLE,
          module: { completed: 0, total: 5 },
          projects: { completed: 0, total: 2 },
          currentProject: {
            title: 'Основы JavaScript',
            completed: 0,
            total: 4,
          },
          currentLesson: { title: 'Переменные' },
          stepTimes: EMPTY_BANDS,
          enrolledAt: ENROLLED_AT,
          sessions: { count: 0, closed: 0, unclosed: 0 },
        },
      },
    },
    withSessions: {
      label: 'Занятия есть',
      description:
        'Студент: двенадцать занятий, из десяти завершённых три закрыты таймером, пять дней без занятий.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'studying', signs: [] },
        status: { kind: 'idle', days: 5 },
        lastActivity: { hours: 120 },
        progress: {
          ...STUDYING,
          sessions: { count: 12, closed: 10, unclosed: 3 },
        },
      },
    },
    noClosed: {
      label: 'Закрытых занятий нет',
      description:
        'Студент: занятия есть, но все восстановлены по отметкам — доля не считается.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'studying', signs: [] },
        status: { kind: 'onTrack' },
        lastActivity: { hours: 5 },
        progress: {
          ...STUDYING,
          sessions: { count: 3, closed: 0, unclosed: 0 },
        },
      },
    },
    noSessions: {
      label: 'Занятий ещё не было',
      description:
        'Студент: шаг пройден, а занятий нет — «Занятий: 0», доли нет.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'studying', signs: [] },
        status: { kind: 'onTrack' },
        progress: {
          title: TITLE,
          module: { completed: 1, total: 5 },
          projects: { completed: 0, total: 2 },
          currentProject: {
            title: 'Основы JavaScript',
            completed: 1,
            total: 4,
          },
          currentLesson: { title: 'Переменные' },
          stepTimes: EMPTY_BANDS,
          enrolledAt: ENROLLED_AT,
          sessions: { count: 0, closed: 0, unclosed: 0 },
        },
      },
    },
    paused: {
      label: 'На паузе',
      description:
        'Студент на паузе по 27 мая: первой строкой «⏸ На паузе по …» без дней и темпа, затем паузы в потоке и последнее занятие.',
      params: { studentId: RECORD },
      data: {
        audience: 'student',
        streamId: STREAM,
        student: { state: 'studying', signs: [] },
        status: { kind: 'paused', lastDay: '2027-05-27' },
        pauses: { count: 2, days: 18, termDays: 30 },
        lastActivity: { hours: 72 },
        progress: STUDYING,
      },
    },
    guestStudying: {
      label: 'Гость: запись учится',
      description:
        'Не студент записи и не ментор её потока: имя студента и тот же прогресс; долго без занятий.',
      params: { studentId: RECORD },
      data: {
        audience: 'guest',
        streamId: STREAM,
        student: { name: NAME, state: 'studying', signs: [] },
        status: { kind: 'longIdle', days: 9 },
        lastActivity: { hours: 216 },
        progress: STUDYING,
      },
    },
    guestProgramDone: {
      label: 'Гость: программа пройдена',
      description:
        'Гость смотрит запись, у которой программа пройдена, итога нет.',
      params: { studentId: RECORD },
      data: {
        audience: 'guest',
        streamId: STREAM,
        student: { name: NAME, state: 'programDone', signs: [] },
        status: { kind: 'awaitsOutcome' },
        lastActivity: { hours: 72 },
        progress: FINISHED,
      },
    },
    guestLeft: {
      label: 'Гость: запись закрыта',
      description: 'Студент ушёл: прогресс виден, как у живой записи.',
      params: { studentId: RECORD },
      data: {
        audience: 'guest',
        streamId: STREAM,
        student: { name: NAME, state: 'left', signs: ['left_voluntarily'] },
        progress: LEFT,
      },
    },
    mentorStudying: {
      label: 'Ментор: запись учится',
      description:
        'Ментор потока: «Итог» и «История шагов» на месте, пауза пять дней.',
      params: { studentId: RECORD },
      data: {
        audience: 'mentor',
        streamId: STREAM,
        student: { name: NAME, state: 'studying', signs: [] },
        status: { kind: 'idle', days: 5 },
        lastActivity: { hours: 120 },
        progress: STUDYING,
      },
    },
    mentorProgramDone: {
      label: 'Ментор: программа пройдена',
      description: 'Ментор потока: программа пройдена, итога нет — ждёт его.',
      params: { studentId: RECORD },
      data: {
        audience: 'mentor',
        streamId: STREAM,
        student: { name: NAME, state: 'programDone', signs: [] },
        status: { kind: 'awaitsOutcome' },
        lastActivity: { hours: 72 },
        progress: FINISHED,
      },
    },
    mentorOutcome: {
      label: 'Ментор: итог поставлен',
      description:
        'Ментор потока: итог модуля уже есть, его можно пересмотреть.',
      params: { studentId: RECORD },
      data: {
        audience: 'mentor',
        streamId: STREAM,
        student: { name: NAME, state: 'advanced', signs: [] },
        progress: FINISHED,
      },
    },
    mentorLeft: {
      label: 'Ментор: запись закрыта',
      description:
        'Ментор потока: студент ушёл — «Итог» скрыт, «История шагов» осталась, как у любой аудитории.',
      params: { studentId: RECORD },
      data: {
        audience: 'mentor',
        streamId: STREAM,
        student: { name: NAME, state: 'left', signs: ['stopped_studying'] },
        progress: LEFT,
      },
    },
  },
});
