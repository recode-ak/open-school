import { F, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import type { ModuleOutcome } from './student.state';

/** День простоя, с которого студенту открывается задача «Учёба стоит» (один раз на простой). */
export const WARN_AFTER_DAYS = 3;
/**
 * Записан до запуска и с запуска ни одного занятия: полных суток от запуска,
 * с которых студенту открывается задача «Учёба стоит» — первый обход после
 * целых суток, 2-й день потока (SC-8). Остальным — `WARN_AFTER_DAYS`.
 */
export const WARN_NOT_STARTED_AFTER_DAYS = 1;
/** День простоя, с которого ментору открывается задача «не занимается» (один раз на простой). */
export const REPORT_AFTER_DAYS = 7;
/**
 * Полных дней от конца паузы до задачи ментору «не занимается», если в простое
 * была пауза: вместо 7-го дня (студент не вернулся после паузы). Столько же
 * полных дней для учёбы нужно, чтобы итог недели назвал его «не учился».
 */
export const REPORT_AFTER_PAUSE_DAYS = 2;
/**
 * Шаг цепочки срока без занятий, полных дней: от предупреждения студенту до
 * предупреждения ментору и от него до записи «перестал учиться».
 */
export const LAPSE_STEP_DAYS = 2;
/**
 * Час обхода простоя по UTC (09:00 по школе в UTC+5): миг решения
 * (`IdleSweepTime`) и прогноз дат цепочки срока — одно знание.
 */
export const INACTIVITY_SWEEP_AT = { hour: 4, minute: 0 } as const;
/** С этого часа (21:00 по школе) обход людей не беспокоит: повторит завтра. */
export const INACTIVITY_SWEEP_UNTIL = { hour: 16 } as const;
/**
 * Чего ждёт запись от ментора — вид вести ждущему (`waitNoticed`): заявка в
 * идущий поток, просьба вернуться, итог за пройденную программу.
 */
export const WaitWhatVo = F.picklist(
  ['enrollment', 'return', 'outcome'],
  'чего ждёт запись: заявка в поток, просьба вернуться или итог',
);
export type WaitWhat = v.InferOutput<typeof WaitWhatVo>;
/** Длина минуты в мс: единица таймера занятия и отметок простоя. */
export const MINUTE_MS = 60 * 1000;
/** Таймер занятия: минут без действий до автозакрытия (снимок в занятии: смена константы не меняет идущие). */
export const SESSION_IDLE_MINUTES = 60;
/**
 * Напоминания перед автозакрытием: «осталось N минут», по убыванию — в
 * порядке отправки; номер напоминания — отметка `remindersSent`.
 */
export const SESSION_REMINDERS_MINUTES_LEFT = [20, 10] as const;
/** Окно возврата занятия, закрытого по таймеру: минут от автозакрытия. */
export const SESSION_RETURN_WINDOW_MINUTES = 180;
/** Шаг обхода занятий (`sessionSweep`), минут: меньше промежутков между порогами напоминаний. */
export const SWEEP_INTERVAL_MINUTES = 2;

const description = v.description;

/** Итог занятия: отрезок, длительность и шаги, отмеченные в нём самим студентом. */
export const SessionSummaryVo = v.pipe(
  v.object({
    startedAt: F.timestamp('начала занятия'),
    endedAt: F.timestamp('окончания занятия'),
    durationMinutes: F.int('Полных минут занятия'),
    steps: F.int('Шагов, отмеченных студентом в занятии'),
  }),
  description('Итог занятия'),
);
export type SessionSummary = v.InferOutput<typeof SessionSummaryVo>;

/**
 * Пауза, которую кончило действие студента (начало или возврат занятия):
 * последний день по сроку — для заметки «пауза закончилась».
 */
export const PauseEndedVo = v.pipe(
  v.object({
    lastDay: F.string('Последний день паузы по сроку — ГГГГ-ММ-ДД дня школы'),
  }),
  description('Пауза, которую кончило это действие; нет — паузы не было'),
);

/** Итог занятия, закрытого в другой записи человека, с потоком этой записи. */
export const ClosedElsewhereVo = v.pipe(
  v.object({
    streamId: F.uuid('потока закрытого занятия'),
    ...SessionSummaryVo.entries,
  }),
  description(
    'Итог занятия, закрытого началом или возвратом занятия в другом потоке',
  ),
);
export type ClosedElsewhere = v.InferOutput<typeof ClosedElsewhereVo>;

/**
 * Категория исхода студента: завершил / забросил / учится / заявка ждёт
 * решения / заявка отклонена.
 */
export const OutcomeCategoryVo = F.picklist(
  ['completed', 'abandoned', 'in_progress', 'requested', 'declined'],
  'категории исхода студента',
);
export type OutcomeCategory = v.InferOutput<typeof OutcomeCategoryVo>;

/**
 * Признак исхода: завершения (`passed`, `not_mastered`, `unfinished` — по
 * исходу модуля) или ухода: `left_voluntarily` — покинул сам,
 * `stopped_studying` — перестал учиться (запись платформы по сроку без
 * занятий и прежние записи ментора). Признаки вычисляются, не хранятся.
 */
export const OutcomeSignVo = F.picklist(
  [
    'passed',
    'not_mastered',
    'unfinished',
    'never_started',
    'left_voluntarily',
    'stopped_studying',
  ],
  'признака исхода студента',
);
export type OutcomeSign = v.InferOutput<typeof OutcomeSignVo>;
/** Признак исхода модуля — подмножество `OutcomeSign` у завершённой записи. */
export type ModuleSign = Extract<
  OutcomeSign,
  'passed' | 'not_mastered' | 'unfinished'
>;

/** Прогресс: завершено / всего / процент. */
export const ProgressVo = v.pipe(
  v.object({
    completed: F.int('завершённых'),
    total: F.int('всего'),
    percent: F.int('процент завершённых'),
  }),
  description('Прогресс студента'),
);
export type Progress = v.InferOutput<typeof ProgressVo>;

/** Статус узла дерева навигации: пройден / в процессе / закрыт. */
export const NodeStatusVo = F.picklist(
  ['completed', 'current', 'locked'],
  'статуса узла',
);
export type NodeStatus = v.InferOutput<typeof NodeStatusVo>;

/** Узел шага в дереве навигации. */
export const StepNodeVo = v.pipe(
  v.object({
    stepId: F.uuid('шага'),
    status: NodeStatusVo,
    index: F.int('шага в уроке (с 1)'),
  }),
  description('Шаг в дереве навигации'),
);
export type StepNode = v.InferOutput<typeof StepNodeVo>;

/** Узел урока в дереве навигации. */
export const LessonNodeVo = v.pipe(
  v.object({
    lessonId: F.uuid('урока'),
    title: F.string('Заголовок урока'),
    status: NodeStatusVo,
    completedSteps: F.int('завершённых шагов урока'),
    totalSteps: F.int('шагов в уроке'),
    steps: v.pipe(v.array(StepNodeVo), description('Шаги урока')),
  }),
  description('Урок в дереве навигации'),
);
export type LessonNode = v.InferOutput<typeof LessonNodeVo>;

/** Узел проекта в дереве навигации. */
export const ProjectNodeVo = v.pipe(
  v.object({
    projectId: F.uuid('проекта'),
    title: F.string('Заголовок проекта'),
    status: NodeStatusVo,
    completedLessons: F.int('уроков с завершёнными шагами'),
    totalLessons: F.int('уроков в проекте'),
    lessons: v.pipe(v.array(LessonNodeVo), description('Уроки проекта')),
  }),
  description('Проект в дереве навигации'),
);
export type ProjectNode = v.InferOutput<typeof ProjectNodeVo>;

/** Дерево навигации: проекты → уроки → шаги с прогрессом. */
export const NavigationTreeVo = v.pipe(
  v.object({
    projects: v.pipe(v.array(ProjectNodeVo), description('Проекты модуля')),
  }),
  description('Дерево навигации студента по модулю'),
);
export type NavigationTree = v.InferOutput<typeof NavigationTreeVo>;

/** Шаги урока для показа: заголовки, индексы (с 1) и статусы. */
export const LessonStepsVo = v.pipe(
  v.object({
    lessonTitle: F.string('Заголовок урока'),
    lessonIndex: F.int('урока в проекте (с 1)'),
    projectTitle: F.string('Заголовок проекта'),
    projectIndex: F.int('проекта в модуле (с 1)'),
    steps: v.pipe(v.array(StepNodeVo), description('Шаги урока')),
  }),
  description('Шаги урока для показа студенту'),
);
export type LessonSteps = v.InferOutput<typeof LessonStepsVo>;

/** Позиция шага в снимке контента: индексы с 1. */
export const StepPositionVo = v.pipe(
  v.object({
    projectIndex: F.int('проекта (с 1)'),
    projectTitle: F.string('Заголовок проекта'),
    lessonIndex: F.int('урока (с 1)'),
    lessonTitle: F.string('Заголовок урока'),
    stepIndex: F.int('шага в уроке (с 1)'),
    totalSteps: F.int('шагов в уроке'),
  }),
  description('Позиция шага в программе модуля'),
);
export type StepPosition = v.InferOutput<typeof StepPositionVo>;

/** Уровень отставания студента. */
export const LagLevelVo = F.picklist(
  ['critical', 'lagging', 'on_track'],
  'уровня отставания',
);
export type LagLevel = v.InferOutput<typeof LagLevelVo>;

/**
 * Причина отставания: без занятий (по часам простоя) или темп ниже, чем у
 * группы. Не пауза: пауза — своё положение (`paused`), не отставание.
 */
export const LagReasonVo = F.picklist(['idle', 'pace'], 'причины отставания');
export type LagReason = v.InferOutput<typeof LagReasonVo>;

/** Отставание студента на момент расчёта. */
export const LagInfoVo = v.pipe(
  v.object({
    lagLevel: LagLevelVo,
    hoursSinceLastActivity: v.pipe(
      v.number(),
      description('Часов с последней активности'),
    ),
    inactiveDays: F.int(
      'полных дней без занятий, без дней паузы (`StudentAr.inactiveDays`): то же число, что у экрана паузы и обхода',
    ),
    hasActivity: v.pipe(
      v.boolean(),
      description(
        'Была ли активность; false — часы 0 не означают «только что»',
      ),
    ),
    lagReason: v.pipe(
      v.optional(LagReasonVo),
      description('Причина отставания; задана только при lagLevel = lagging'),
    ),
    afterPause: v.pipe(
      v.optional(v.literal(true)),
      description(
        'В нынешнем простое была пауза (кончилась сроком): часы — без её дней; не было — поля нет',
      ),
    ),
  }),
  description('Отставание студента'),
);
export type LagInfo = v.InferOutput<typeof LagInfoVo>;

/** Запись состава потока по отставанию: студент и его отставание. */
export const RosterEntryVo = v.pipe(
  v.object({ studentId: F.uuid('записи студента'), ...LagInfoVo.entries }),
  description('Отставание студента потока'),
);
export type RosterEntry = v.InferOutput<typeof RosterEntryVo>;

/**
 * Диапазон времени на шаг: границы в минутах (нижняя включительно, верхняя —
 * нет) и число завершённых шагов в нём. Факт, а не оценка: слова диапазона —
 * у экрана.
 */
export const StepTimeBandVo = v.pipe(
  v.object({
    fromMinutes: F.int('нижняя граница диапазона, минут, включительно'),
    toMinutes: v.optional(
      F.int(
        'верхняя граница диапазона, минут, не включительно; нет — без верхней',
      ),
    ),
    count: F.int('завершённых шагов в диапазоне'),
  }),
  description('Диапазон времени на шаг и число шагов в нём'),
);
export type StepTimeBand = v.InferOutput<typeof StepTimeBandVo>;

/** Занятия записи для карточки: сколько их и сколько закрыто не самим студентом. */
export const SessionStatsVo = v.pipe(
  v.object({
    count: F.int('занятий записи, включая восстановленные и идущее'),
    closed: F.int(
      'закрытых не восстановленных занятий — база счёта незакрытых; идущее и восстановленные не входят',
    ),
    unclosed: F.int(
      'из закрытых не восстановленных — закрытых по таймеру или возвращённых',
    ),
  }),
  description('Занятия студента: число, закрытые и из них незакрытые самим'),
);
export type SessionStats = v.InferOutput<typeof SessionStatsVo>;

/** Данные карточки студента. */
export const StudentCardVo = v.pipe(
  v.object({
    moduleProgress: ProgressVo,
    currentProject: v.optional(
      v.pipe(
        v.object({
          title: F.string('Заголовок проекта'),
          progress: ProgressVo,
        }),
        description('Текущий проект студента'),
      ),
    ),
    currentLesson: v.optional(
      v.pipe(
        v.object({ title: F.string('Заголовок урока') }),
        description('Текущий урок студента'),
      ),
    ),
    medianTimeMinutes: v.pipe(
      v.nullable(v.number()),
      description('Медиана минут на шаг; null — завершённых шагов нет'),
    ),
    stepTimeBands: v.pipe(
      v.array(StepTimeBandVo),
      description('Завершённые шаги по диапазонам времени на шаг'),
    ),
    hoursSinceLastActivity: v.pipe(
      v.number(),
      description('Часов с последней активности'),
    ),
    inactiveDays: F.int(
      'полных дней без занятий, без дней паузы (`StudentAr.inactiveDays`): то же число, что у экрана паузы и обхода',
    ),
    lagLevel: LagLevelVo,
    lagReason: v.pipe(
      v.optional(LagReasonVo),
      description('Причина отставания; задана только при lagLevel = lagging'),
    ),
    hoursSinceLastStudy: v.pipe(
      v.optional(v.number()),
      description(
        'Часов с последнего занятия; нет — занятий не было (выдача шага не занятие)',
      ),
    ),
    idleFrom: v.optional(
      F.timestamp(
        'начала счёта дней без занятий: позднее из последней активности и возврата в поток; нет — ни того, ни другого',
      ),
    ),
    idleFromStudy: v.pipe(
      v.boolean(),
      description(
        'Счёт дней без занятий начат не последним занятием (возврат в поток, запуск, одобрение, выдача шага без занятия) — экран называет начало счёта (К-5а)',
      ),
    ),
    pauseInIdleLastDay: v.optional(
      F.string(
        'Последний день паузы, кончившейся сроком в нынешнем простое — ГГГГ-ММ-ДД дня школы; её дни не в счёте',
      ),
    ),
    sessions: SessionStatsVo,
  }),
  description('Карточка студента'),
);
export type StudentCard = v.InferOutput<typeof StudentCardVo>;

/**
 * Результат завершения шага студентом: уровень перехода и следующий шаг.
 * `stream` — шаги потока закончились (исход указывает ментор).
 */
export const CompletionResultVo = v.pipe(
  v.variant('level', [
    v.object({
      level: F.picklist(['step'], 'уровня: шаг'),
      currentStepId: F.uuid('следующего шага'),
    }),
    v.object({
      level: F.picklist(['lesson'], 'уровня: урок'),
      currentStepId: F.uuid('следующего шага'),
      completedLessonId: F.uuid('завершённого урока'),
    }),
    v.object({
      level: F.picklist(['project'], 'уровня: проект'),
      currentStepId: F.uuid('следующего шага'),
      completedProjectId: F.uuid('завершённого проекта'),
    }),
    v.object({
      level: F.picklist(['stream'], 'уровня: поток'),
      completed: F.boolean('шаги потока закончились'),
    }),
    v.object({
      level: F.picklist(['already_completed'], 'уровня: шаг уже завершён'),
      currentStepId: F.uuid('текущего шага студента'),
    }),
  ]),
  description('Результат завершения шага'),
);
export type CompletionResult = v.InferOutput<typeof CompletionResultVo>;

/**
 * Запись истории шагов студента. `studyMs` — время в занятиях, а не
 * `completedAt − issuedAt`: ночи и ожидание в него не входят.
 */
export const StepHistoryEntryVo = v.pipe(
  v.object({
    stepId: F.uuid('шага'),
    issuedAt: F.timestamp('выдачи шага'),
    completedAt: v.optional(F.timestamp('завершения шага')),
    studyMs: v.pipe(
      v.optional(v.number()),
      description(
        'Время на шаг в занятиях, миллисекунд; пусто — шаг не завершён, зачтён синхронизацией или завершён вне занятий',
      ),
    ),
    credited: F.boolean(
      'Шаг зачтён синхронизацией контента, а не пройден студентом',
    ),
    position: v.pipe(
      v.optional(StepPositionVo),
      description('Позиция шага в программе потока; шага нет в снимке — пусто'),
    ),
  }),
  description('Шаг в истории студента'),
);
export type StepHistoryEntry = v.InferOutput<typeof StepHistoryEntryVo>;

/**
 * Что правилу простоя нужно знать о студенте сверх записи: снимок программы
 * и статус знает поток (DOM-04), «ждёт итога» считает `StudentProgressDqs`.
 */
export type InactivityFacts = {
  /** Программа пройдена, итога нет — `StudentProgressDqs.awaitsOutcome()`. */
  readonly awaitsOutcome: boolean;
  /** Поток записи идёт — `StreamAr.isRunning()`; до запуска и после — простоя нет. */
  readonly streamRunning: boolean;
  /** Срок без занятий потока в днях — `StreamAr.idleTermDays()`. */
  readonly idleTermDays: number;
  /**
   * Запись учится с запуска потока — записан до запуска (`activeSince`
   * записи — момент запуска, `StreamAr.isLaunchedAt`). Принят в идущий поток,
   * возвращён или поток запущен до поля `launchedAt` — нет.
   */
  readonly fromLaunch?: true;
};

/**
 * Прогноз цепочки срока: предупреждение студенту (было — `warned`, его
 * момент; нет — ближайший обход по правилу), сообщение ментору о записи
 * (было — его момент; нет — ближайший обход через 2 дня после предупреждения)
 * и запись «перестал учиться», если учёба так и будет стоять. Даты — моменты
 * обхода.
 */
export type LapseOutlook = {
  readonly warnAt: Timestamp;
  readonly warned: boolean;
  readonly mentorAt: Timestamp;
  readonly recordAt: Timestamp;
};

/**
 * Простой записи на момент: полные дни, ждут ли задачи студента и ментора,
 * отметки обхода, решение «Напомнить позже», прогноз цепочки срока и пауза — ответ
 * `StudentAr.idleState`.
 */
export type IdleState = {
  readonly days: number;
  readonly stalled: boolean;
  readonly idle: boolean;
  readonly studentNoticedAt?: Timestamp;
  readonly mentorNoticedAt?: Timestamp;
  readonly keep?: { readonly at: Timestamp; readonly until?: Timestamp };
  readonly lapse?: LapseOutlook;
  /** Когда о простое узнает ментор, если учёба так и будет стоять — момент обхода. */
  readonly mentorLearnsAt?: Timestamp;
  /** Конец паузы, кончившейся сроком в нынешнем простое. */
  readonly pauseInIdleUntil?: Timestamp;
  /**
   * Записан до запуска и с запуска ни одного занятия: суток от запуска вверх
   * (текст «поток идёт N дн., а учёба ещё не начата»); иначе — нет.
   */
  readonly notStartedDays?: number;
};

/**
 * Сроки готовых кнопок «Напомнить позже» на момент чтения — моменты, тем же
 * правилом, что `StudentAr.keep` (К3): начало дня школы через 7 и 14 дней.
 */
export const KeepEndsVo = v.pipe(
  v.object({
    week: F.timestamp('напоминания «Через неделю»'),
    twoWeeks: F.timestamp('напоминания «Через две недели»'),
  }),
  description(
    'Моменты напоминания для «Через неделю» и «Через две недели» — тем же правилом, что keepStudent; есть, пока «Напомнить позже» возможно',
  ),
);
export type KeepEnds = v.InferOutput<typeof KeepEndsVo>;

/** Текущий шаг записи в программе потока: адрес шага и урок. */
export const CurrentStepVo = v.pipe(
  v.object({
    projectId: F.uuid('проекта шага'),
    lessonId: F.uuid('урока шага'),
    stepId: F.uuid('шага'),
    lessonTitle: F.string('Заголовок урока шага'),
    lessonIndex: F.int('Номер урока в проекте, с 1'),
  }),
  description('Текущий шаг записи: адрес и урок'),
);
export type CurrentStep = v.InferOutput<typeof CurrentStepVo>;

/**
 * Вид входа в поток для новой записи: в набор — зачисление, в идущий
 * поток — заявка ментору. Выбирает поток (`StreamAr.entry()`).
 */
export type StudentEntry = 'enrollment' | 'request';

/** Нынешний исход записи и кто его поставил; `by` нет — автора не хранили. */
export type StudentOutcome = {
  readonly outcome: ModuleOutcome;
  readonly by?: string;
};
