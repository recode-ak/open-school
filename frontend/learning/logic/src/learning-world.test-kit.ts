import {
  type ContentSnapshot,
  StepErrors,
  type StepView,
} from '@o-scl/domain/course/contract';
import {
  GetMyCampaignsUcDef,
  type MyCampaignCard,
} from '@o-scl/domain/peer-review/contract';
import {
  CompleteStepUcDef,
  type CompletionResult,
  EndSessionUcDef,
  GetStreamLessonStepsUcDef,
  GetStreamStepUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  ListOwnStudentsUcDef,
  type NavigationTree,
  type PauseState,
  ReturnSessionUcDef,
  StartSessionUcDef,
  StreamErrors,
  type StreamWithRights,
  StudentErrors,
  type StudentStatus,
  type StudentView,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  CoreErrors,
  type DomainError,
  ErrorDef,
  err,
  type OutputOf,
  ok,
} from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { LearningTestSet } from './learning-test-set.test-kit';

// Мир тестов кода экранов программы и хаба учёбы: что отвечают чтения потока,
// записи студента (любого статуса), дерева прогресса и шагов, `listOwnStudents`
// (записи человека в порядке добавления — мир их не сортирует) и команда
// `completeStep`.
// Права и аудитория приходят из ответов `getStream`/`getStudentInStream` как
// есть — тест их не вычисляет. Порт `getStudentInStream` не несёт актора:
// ответ — запись мира в потоке, а кто смотрит, определяет сам тест
// (`withViewerRecord`: своя запись, записи нет, чужая запись того же потока).
// Имена и тексты вымышленные.

/** Зритель, ментор и модуль мира. */
export const VIEWER = '00000000-0000-4000-8000-0000000a0001';
export const MENTOR = '00000000-0000-4000-8000-0000000a0002';
export const MODULE = '00000000-0000-4000-8000-0000000a0101';

/** Идентификатор потока по номеру. */
export const streamId = (n: number): string =>
  `00000000-0000-4000-8000-0000000b${String(n).padStart(4, '0')}`;

/** Старт потоков мира: 01.10.2026 05:00 UTC. */
export const START = Date.UTC(2026, 9, 1, 5);

const T0 = Date.UTC(2026, 7, 26, 10);

/** Начало занятия в ответах команд занятия мира: 05.12.2026 14:40 UTC. */
const SESSION_AT = Date.UTC(2026, 11, 5, 14, 40);

/** Момент записи студента мира (`student().enrolledAt`): 26.08.2026 10:00 UTC. */
export const ENROLLED_AT = T0;

/** Диапазоны времени на шаг как их отдаёт домен: четыре, по порядку. */
export type StepTimeBands = readonly {
  readonly fromMinutes: number;
  readonly toMinutes?: number;
  readonly count: number;
}[];

/** Блок занятия записи, как его отдаёт домен на «сейчас» (`StudentView.session`). */
export type WorldSession = StudentView['session'];

/** Число занятий, закрытые и из них незакрытые самим в карточке прогресса, как их отдаёт домен. */
export type WorldSessions = {
  readonly count: number;
  readonly closed: number;
  readonly unclosed: number;
};

/** Занятий нет: так домен отвечает у записи без занятий. */
export const NO_SESSIONS: WorldSessions = { count: 0, closed: 0, unclosed: 0 };

/** Часов без активности, после которых отставание — без занятий (4 суток, как у домена). */
const LAGGING_AFTER_HOURS = 96;

/** Отставание и последнее занятие в карточке прогресса, как их отдаёт домен. */
export type WorldWatch = {
  readonly lagLevel: 'critical' | 'lagging' | 'on_track';
  readonly hoursSinceLastActivity: number;
  /** Часов с последнего занятия; нет — занятий не было. */
  readonly hoursSinceLastStudy?: number;
};

/** Отставания нет, последняя активность и занятие час назад: так мир отвечает по умолчанию. */
export const ON_TRACK: WorldWatch = {
  lagLevel: 'on_track',
  hoursSinceLastActivity: 1,
  hoursSinceLastStudy: 1,
};

/** Темп студента мира: медиана минут на шаг (`null` — завершённых шагов нет) и диапазоны времени. */
export type StudyPace = {
  readonly median: number | null;
  readonly bands: StepTimeBands;
};

/** Диапазоны без шагов: так домен отвечает, пока ни один шаг не завершён. */
export const NO_PACE: StudyPace = {
  median: null,
  bands: [
    { fromMinutes: 0, toMinutes: 1, count: 0 },
    { fromMinutes: 1, toMinutes: 5, count: 0 },
    { fromMinutes: 5, toMinutes: 15, count: 0 },
    { fromMinutes: 15, count: 0 },
  ],
};

/** Темп примеров экрана прогресса: медиана 4 мин., шаг меньше минуты и два от 1 до 5 минут. */
export const TIMED_PACE: StudyPace = {
  median: 4,
  bands: [
    { fromMinutes: 0, toMinutes: 1, count: 1 },
    { fromMinutes: 1, toMinutes: 5, count: 2 },
    { fromMinutes: 5, toMinutes: 15, count: 0 },
    { fromMinutes: 15, count: 0 },
  ],
};

/** Поток мира: набор, права зрителя (никаких), модуль и ментор мира. */
export const streamOf = (
  n: number,
  extra: Partial<StreamWithRights> = {},
): StreamWithRights => ({
  uuid: streamId(n),
  schoolId: '00000000-0000-4000-8000-0000000a0201',
  mentorId: MENTOR,
  moduleId: MODULE,
  title: `Поток ${n}`,
  description: `Описание потока ${n}`,
  startDate: START,
  status: 'enrollment',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: true,
  acceptsEntry: true,
  createdAt: T0,
  updatedAt: T0,
  version: 1,
  ...extra,
});

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** Контекст рендера с субъектом `uuid`: экран читает `context.subject.uuid`. */
export const subjectContext = (uuid: string = VIEWER) => ({
  subject: { uuid, hasRole: () => false },
});

/** Идентификатор узла программы: `kind` — группа, `n` — номер. */
const programUuid = (kind: string, n: number): string =>
  `00000000-0000-4000-8000-${kind}${String(n).padStart(4, '0')}`;

export const projectId = (n: number): string => programUuid('000000f1', n);
export const lessonId = (n: number): string => programUuid('000000f2', n);
export const stepId = (n: number): string => programUuid('000000f3', n);

/** Запись студента мира — одна на всех, её `uuid` ключ дерева прогресса. */
export const STUDENT_RECORD = '00000000-0000-4000-8000-0000000e0001';

/** Студент потока программы и посторонний (учится в другом потоке). */
export const STUDENT = '00000000-0000-4000-8000-0000000a0003';
export const OUTSIDER = '00000000-0000-4000-8000-0000000a0004';

/**
 * Снимок программы: проект 1 «Основы» (урок 1 «Переменные» — шаги 1–3, урок 2
 * «Функции» — шаг 4) и проект 2 «Массивы» (урок 3 «Методы» — шаг 5).
 * Названия с декором и префиксами: код чистит их сам.
 */
export const PROGRAM_SNAPSHOT: ContentSnapshot = [
  {
    projectId: projectId(1),
    projectTitle: '🚀 Проект: Основы JavaScript',
    lessons: [
      {
        lessonId: lessonId(1),
        lessonTitle: 'Урок: Переменные',
        stepIds: [stepId(1), stepId(2), stepId(3)],
      },
      {
        lessonId: lessonId(2),
        lessonTitle: 'Функции',
        stepIds: [stepId(4)],
      },
    ],
  },
  {
    projectId: projectId(2),
    projectTitle: 'Массивы',
    lessons: [
      { lessonId: lessonId(3), lessonTitle: 'Методы', stepIds: [stepId(5)] },
    ],
  },
];

/** Шаг мира: заголовок, статус в курсе и тело (текст, код или файл). */
type StepSeed = {
  readonly title: string;
  readonly status: 'draft' | 'published' | 'archived';
  readonly body:
    | { readonly kind: 'text'; readonly text: string }
    | { readonly kind: 'code'; readonly code: string }
    | { readonly kind: 'file'; readonly name: string };
};

/** Шаги мира по номеру (`stepId(n)`). */
export const PROGRAM_STEPS: Readonly<Record<number, StepSeed>> = {
  1: {
    title: 'Что такое переменная',
    status: 'published',
    body: {
      kind: 'text',
      text: '# Переменные\n\nИспользуй `let` и **const**.',
    },
  },
  2: {
    title: 'Шаг 2: Объявление',
    status: 'published',
    body: { kind: 'code', code: 'let a = 1;\nconst b = 2;' },
  },
  3: {
    title: '🚧 Задание',
    status: 'draft',
    body: { kind: 'file', name: 'task.pdf' },
  },
  4: {
    title: 'Стрелочные функции',
    status: 'archived',
    body: { kind: 'text', text: 'Тело четвёртого шага.' },
  },
  5: {
    title: 'Map и filter',
    status: 'published',
    body: { kind: 'text', text: 'Тело пятого шага.' },
  },
};

const stepView = (n: number): StepView => {
  const seed = PROGRAM_STEPS[n];
  if (seed === undefined) throw new Error(`нет шага ${n} в мире`);
  const base = {
    uuid: stepId(n),
    moduleId: MODULE,
    description: seed.title,
    status: seed.status,
    createdAt: T0,
    updatedAt: T0,
    version: 1,
  };
  if (seed.body.kind === 'text') {
    return { ...base, kind: 'text', content: seed.body.text };
  }
  if (seed.body.kind === 'code') {
    return {
      ...base,
      kind: 'code',
      content: '',
      code: seed.body.code,
      language: 'js',
    };
  }
  return {
    ...base,
    kind: 'file',
    content: '',
    file: {
      uuid: programUuid('000000f4', n),
      name: seed.body.name,
      mimeType: 'application/pdf',
      size: 10,
    },
  };
};

type NodeStatus = NavigationTree['projects'][number]['status'];

/** Статус узла по статусам детей: все пройдены — пройден, есть текущий — текущий. */
const nodeStatus = (children: readonly NodeStatus[]): NodeStatus => {
  if (children.every((status) => status === 'completed')) return 'completed';
  return children.includes('current') ? 'current' : 'locked';
};

/**
 * Дерево прогресса по снимку `PROGRAM_SNAPSHOT`: первые `completed` шагов
 * (сквозной порядок 1–5) пройдены, следующий текущий, остальные закрыты;
 * `completed` = 5 — программа пройдена, текущего шага нет.
 */
const buildTree = (completed: number): NavigationTree => {
  let ordinal = 0;
  return {
    projects: PROGRAM_SNAPSHOT.map((project) => {
      const lessons = project.lessons.map((lesson) => {
        const steps = lesson.stepIds.map((id, index) => {
          ordinal += 1;
          const status: NodeStatus =
            ordinal <= completed
              ? 'completed'
              : ordinal === completed + 1
                ? 'current'
                : 'locked';
          return { stepId: id, status, index: index + 1 };
        });
        return {
          lessonId: lesson.lessonId,
          title: lesson.lessonTitle,
          status: nodeStatus(steps.map((step) => step.status)),
          completedSteps: steps.filter((step) => step.status === 'completed')
            .length,
          totalSteps: steps.length,
          steps,
        };
      });
      return {
        projectId: project.projectId,
        title: project.projectTitle,
        status: nodeStatus(lessons.map((lesson) => lesson.status)),
        completedLessons: lessons.filter(
          (lesson) => lesson.status === 'completed',
        ).length,
        totalLessons: lessons.length,
        lessons,
      };
    }),
  };
};

/**
 * Дерево «студент дошёл до шага `n`» (1–5): шаги до `n` пройдены, `n` текущий,
 * дальше закрыто. `treeAtStep(2)` — `PROGRAM_TREE`.
 */
export const treeAtStep = (n: number): NavigationTree => buildTree(n - 1);

/** Дерево «программа пройдена»: все шаги пройдены, текущего нет. */
export const FINISHED_TREE: NavigationTree = buildTree(5);

/**
 * Дерево прогресса студента потока программы по умолчанию: шаг 1 пройден,
 * шаг 2 текущий, шаг 3 и всё дальше закрыто. Проект 1 идёт (0 из 2 уроков
 * пройдено), урок 1 идёт (1 из 3 шагов).
 */
export const PROGRAM_TREE: NavigationTree = treeAtStep(2);

/** Прогресс по шагам модуля из дерева: числа и процент, как у `getStudentProgress`. */
const moduleProgress = (tree: NavigationTree) => {
  const steps = tree.projects.flatMap((project) =>
    project.lessons.flatMap((lesson) => lesson.steps),
  );
  const completed = steps.filter((step) => step.status === 'completed').length;
  return {
    completed,
    total: steps.length,
    percent:
      steps.length === 0 ? 0 : Math.round((completed / steps.length) * 100),
  };
};

/**
 * «Ждёт итога» как его отдаёт домен (`StudentProgressDqs.awaitsOutcome`): запись
 * учится и все шаги снимка пройдены; пустой снимок — не ждёт.
 */
const awaitsOutcomeOf = (live: boolean, tree: NavigationTree): boolean => {
  const { completed, total } = moduleProgress(tree);
  return live && total > 0 && completed === total;
};

/**
 * Проекты и карточка студента как их считает домен по дереву: проекты — число
 * пройденных, карточка — текущие проект (шаги внутри него) и урок с названиями
 * из снимка как есть, темп — заданный миром.
 */
const progressCard = (
  tree: NavigationTree,
  pace: StudyPace,
  sessions: WorldSessions,
  watch: WorldWatch,
) => {
  const module = moduleProgress(tree);
  const done = tree.projects.filter((p) => p.status === 'completed').length;
  const current = tree.projects.find((p) => p.status === 'current');
  const stepsOf = (project: NavigationTree['projects'][number]) => {
    const steps = project.lessons.flatMap((lesson) => lesson.steps);
    const completed = steps.filter((s) => s.status === 'completed').length;
    return {
      completed,
      total: steps.length,
      percent:
        steps.length === 0 ? 0 : Math.round((completed / steps.length) * 100),
    };
  };
  const lesson = current?.lessons.find((l) => l.status === 'current');
  return {
    projects: {
      completed: done,
      total: tree.projects.length,
      percent:
        tree.projects.length === 0
          ? 0
          : Math.round((done / tree.projects.length) * 100),
    },
    card: {
      moduleProgress: module,
      ...(current === undefined
        ? {}
        : {
            currentProject: {
              title: current.title,
              progress: stepsOf(current),
            },
          }),
      ...(lesson === undefined
        ? {}
        : { currentLesson: { title: lesson.title } }),
      medianTimeMinutes: pace.median,
      stepTimeBands: pace.bands,
      hoursSinceLastActivity: watch.hoursSinceLastActivity,
      // Как у домена: полные сутки простоя.
      inactiveDays: Math.floor(watch.hoursSinceLastActivity / 24),
      lagLevel: watch.lagLevel,
      // Как у домена: отставание по часам — без занятий, по медиане группы — темп.
      ...(watch.lagLevel === 'lagging'
        ? {
            lagReason:
              watch.hoursSinceLastActivity > LAGGING_AFTER_HOURS
                ? ('idle' as const)
                : ('pace' as const),
          }
        : {}),
      idleFromStudy: false,
      ...(watch.hoursSinceLastStudy === undefined
        ? {}
        : { hoursSinceLastStudy: watch.hoursSinceLastStudy }),
      sessions,
    },
  };
};

/** Идентификатор своей записи в потоке `n` для `listOwnStudents` (ключ дерева прогресса). */
export const ownRecordId = (n: number): string =>
  `00000000-0000-4000-8000-0000000e1${String(n).padStart(3, '0')}`;

/**
 * Своя запись хаба: поток мира `n` (`streamId(n)`, название «Поток n»), статус
 * домена, момент зачисления и дерево прогресса. Поток в ответе по умолчанию
 * идёт (`active`); `stream` переопределяет его поля, `null` — потока в ответе
 * нет. `progress: false` — ответ `getStudentProgress` без `progress`.
 */
export type OwnSeed = {
  readonly n: number;
  /** Идентификатор записи; по умолчанию `ownRecordId(n)` — вторая запись того же потока задаёт свой. */
  readonly uuid?: string;
  readonly status?: StudentStatus;
  readonly enrolledAt?: number;
  readonly tree?: NavigationTree;
  readonly stream?: Partial<StreamWithRights> | null;
  readonly progress?: boolean;
  /** Блок занятия записи; по умолчанию занятий нет (`{}`). */
  readonly session?: WorldSession;
  /** Признак домена «ждёт итога»; по умолчанию — как считает домен: учится и дерево пройдено. */
  readonly awaitsOutcome?: boolean;
  /** С какого момента ждёт итога (`progress.awaitsOutcomeSince`); по умолчанию — нет. */
  readonly awaitsOutcomeSince?: number;
  /** Ждущая просьба вернуться (`listOwnStudents.returnAskedAt`); по умолчанию — нет. */
  readonly returnAskedAt?: number;
  /** Признаки исхода записи (`outcome.signs`); по умолчанию признаков нет. */
  readonly signs?: readonly StudentView['outcome']['signs'][number][];
  /**
   * Пауза записи (`progress.pause`); по умолчанию — паузы нет и взять можно,
   * а при идущем занятии — нельзя (`session`), как отвечает домен.
   */
  readonly pause?: PauseState;
};

type OwnEntry = {
  readonly seed: OwnSeed;
  readonly student: ReturnType<typeof ownStudent>;
  readonly stream: StreamWithRights | undefined;
};

/** Пауза по умолчанию: при идущем занятии взять нельзя, иначе — можно. */
const pauseOf = (session: WorldSession): PauseState =>
  session.open === undefined
    ? NO_PAUSE
    : { ...NO_PAUSE, offer: 'none', noneReason: 'session' };

/** Запись студента как её отдаёт домен: статус, исход и ответы вопросов агрегата. */
const ownStudent = (seed: OwnSeed) => {
  const status = seed.status ?? 'active';
  const live = status === 'enrolled' || status === 'active';
  return {
    uuid: seed.uuid ?? ownRecordId(seed.n),
    streamId: streamId(seed.n),
    userId: VIEWER,
    enrolledAt: seed.enrolledAt ?? T0,
    status,
    currentStepId: '00000000-0000-4000-8000-0000000e0002',
    steps: [],
    createdAt: T0,
    updatedAt: T0,
    version: 1,
    outcome: {
      category: live
        ? ('in_progress' as const)
        : status === 'abandoned'
          ? ('abandoned' as const)
          : status === 'requested' || status === 'declined'
            ? status
            : ('completed' as const),
      signs: [...(seed.signs ?? [])],
    },
    inProgress: live,
    enrolled: status === 'enrolled',
    neverStarted: false,
    passed: status === 'advanced',
    session: seed.session ?? {},
  };
};

/**
 * Состояние записи студента в мире: учится, закрыта (ушёл, `abandoned`) или
 * с итогом (статус домена); все, кроме `active`, — `inProgress: false`.
 */
export type RecordState =
  | 'active'
  | 'closed'
  | 'advanced'
  | 'not_advanced'
  | 'unfinished';

type WorldRecord = { readonly userId: string; readonly state: RecordState };

/**
 * Запись вызывающего в потоке, как её видит `getStudentInStream`: `self` — та же
 * запись мира, `none` — записи нет (гость, ментор, организатор), `other` —
 * другая запись того же потока (однокурсник).
 */
export type ViewerRecord = 'self' | 'none' | 'other';

/** Идентификатор «чужой» записи того же потока (`viewerRecord: 'other'`). */
export const OTHER_RECORD = '00000000-0000-4000-8000-0000000e0009';

/** Мир кода экранов программы: потоки, живые записи, дерево прогресса и шаги. */
export class LearningWorld {
  readonly streams = new Map<string, StreamWithRights>();
  /** Запись студента по потоку (одна на поток): своя запись зрителя любого статуса. */
  readonly records = new Map<string, WorldRecord>();
  /** Дерево прогресса записи студента; нет — `getStudentProgress` отказывает. */
  tree: NavigationTree | undefined;
  /** Темп студента: медиана и диапазоны времени в карточке прогресса. */
  pace: StudyPace = NO_PACE;
  /** Дней в обучении в ответе `getStudentProgress` (`progress.days`); нет — домен не посчитал. */
  days: number | undefined;
  /** Запись жива, а прогресса в ответе нет: экран программы закрывается отказом. */
  progressGone = false;
  /** Признаки исхода записи студента программы (`student().outcome.signs`). */
  signs: Readonly<StudentView['outcome']['signs']> = [];
  /** Блок занятия записи студента программы (`student().session`); по умолчанию занятий нет. */
  session: WorldSession = {};
  /** Пауза записи студента программы (`progress.pause`); по умолчанию — как у своей записи без паузы. */
  pause: PauseState | undefined;
  /** Число занятий и доля незакрытых в карточке прогресса. */
  sessions: WorldSessions = NO_SESSIONS;
  /** Отставание и последняя активность в карточке прогресса. */
  watch: WorldWatch = ON_TRACK;
  /** Признак «ждёт итога» ответом домена; `undefined` — как считает домен по дереву и записи. */
  awaitsOutcome: boolean | undefined;
  /** Что `getStudentInStream` отвечает вызывающему: его запись, «записи нет» или чужая запись потока. */
  viewerRecord: ViewerRecord = 'self';
  /** Профили людей для `getUsersByIds`: имя по id; прочие — без профиля. */
  private readonly people = new Map<string, string>();
  private sessionRefusal: DomainError | undefined;
  private closedElsewhere: string | undefined;
  private pauseEnded: string | undefined;
  /** Шаги, чьё чтение `getStreamStep` отвечает отказом. */
  readonly refusedSteps = new Set<string>();
  /** Свои записи хаба в порядке добавления: ровно в таком порядке их отдаёт `listOwnStudents`. */
  readonly own: OwnEntry[] = [];
  private completion: CompletionResult | undefined;
  private completionRefusal: DomainError | undefined;
  private campaigns: readonly MyCampaignCard[] = [];

  /** Поток: свойства — как в ответе `getStream`. */
  withStream(stream: StreamWithRights): this {
    this.streams.set(stream.uuid, stream);
    return this;
  }

  /** Запись человека в потоке `id`: учится (`active`) или закрыта (`closed`, ушёл). */
  withRecord(userId: string, id: string, state: RecordState = 'active'): this {
    this.records.set(id, { userId, state });
    return this;
  }

  /**
   * Своя запись хаба: попадает в ответ `listOwnStudents` (в порядке добавления,
   * без сортировки) и в `getStudentProgress` по её `uuid` с собственным деревом
   * (по умолчанию `PROGRAM_TREE`).
   */
  withOwn(seed: OwnSeed): this {
    const stream =
      seed.stream === null
        ? undefined
        : streamOf(seed.n, { status: 'active', ...seed.stream });
    this.own.push({ seed, student: ownStudent(seed), stream });
    return this;
  }

  /** Живые кампании отзывов человека: так отвечает `getMyCampaigns` (по умолчанию — окон нет). */
  withCampaigns(...cards: readonly MyCampaignCard[]): this {
    this.campaigns = cards;
    return this;
  }

  /** `completeStep` отвечает этим результатом. */
  withCompletion(result: CompletionResult): this {
    this.completion = result;
    this.completionRefusal = undefined;
    return this;
  }

  /** `completeStep` отказывает этой ошибкой. */
  withCompletionRefusal(error: DomainError): this {
    this.completionRefusal = error;
    return this;
  }

  /** Дерево прогресса записи студента (её `uuid` — `STUDENT_RECORD`). */
  withTree(tree: NavigationTree = PROGRAM_TREE): this {
    this.tree = tree;
    return this;
  }

  /** Блок занятия записи студента программы: идёт, последнее закрытое, окно возврата. */
  withSession(session: WorldSession): this {
    this.session = session;
    return this;
  }

  /** Пауза записи студента программы в ответе `getStudentProgress`. */
  withPause(pause: PauseState): this {
    this.pause = pause;
    return this;
  }

  /** Число занятий и доля незакрытых в карточке прогресса (по умолчанию — занятий нет). */
  withSessions(sessions: WorldSessions): this {
    this.sessions = sessions;
    return this;
  }

  /** Все четыре команды занятия отказывают этой ошибкой (по умолчанию отвечают успехом). */
  withSessionRefusal(error: DomainError): this {
    this.sessionRefusal = error;
    return this;
  }

  /**
   * Начало и возврат занятия закрывают открытое занятие в потоке
   * `streamId`: в ответе `startSession` и `returnSession` — `closedElsewhere`
   * (по умолчанию его нет).
   */
  withClosedElsewhere(streamId: string): this {
    this.closedElsewhere = streamId;
    return this;
  }

  /**
   * Начало и возврат занятия кончают паузу с последним днём `lastDay`: в
   * ответе `startSession` и `returnSession` — `pauseEnded` (по умолчанию нет).
   */
  withPauseEnded(lastDay: string): this {
    this.pauseEnded = lastDay;
    return this;
  }

  /** Темп студента в карточке прогресса (по умолчанию — завершённых шагов нет). */
  withPace(pace: StudyPace): this {
    this.pace = pace;
    return this;
  }

  /** Отставание и последняя активность в карточке прогресса (по умолчанию — в темпе, час назад). */
  withWatch(watch: WorldWatch): this {
    this.watch = watch;
    return this;
  }

  /** Признак «ждёт итога» ответом домена: тест задаёт его сам, а не выводит из дерева. */
  withAwaitsOutcome(flag: boolean): this {
    this.awaitsOutcome = flag;
    return this;
  }

  /** Что `getStudentInStream` отвечает вызывающему (по умолчанию — запись мира, она же его). */
  withViewerRecord(viewer: ViewerRecord): this {
    this.viewerRecord = viewer;
    return this;
  }

  /** Профиль человека для `getUsersByIds`; без него пакет его не находит. */
  withPerson(userId: string, name: string): this {
    this.people.set(userId, name);
    return this;
  }

  /** Признаки исхода записи студента (причина ухода, «не начинал»); по умолчанию их нет. */
  withSigns(signs: Readonly<StudentView['outcome']['signs']>): this {
    this.signs = signs;
    return this;
  }

  /** Дней в обучении, которые домен отдал в прогрессе студента программы. */
  withDays(days: number): this {
    this.days = days;
    return this;
  }

  /** Ответ без `progress`: запись есть, а потока, по чьему снимку он считается, нет. */
  withProgressGone(): this {
    this.progressGone = true;
    return this;
  }

  /** Поток программы: снимок `PROGRAM_SNAPSHOT`, шаги и тела — `PROGRAM_STEPS`. */
  withProgram(extra: Partial<StreamWithRights> = {}): this {
    return this.withStream(
      streamOf(1, { contentSnapshot: PROGRAM_SNAPSHOT, ...extra }),
    );
  }

  /** Чтение тела шага `n` отвечает отказом (после того, как шаг найден). */
  withRefusedStep(n: number): this {
    this.refusedSteps.add(stepId(n));
    return this;
  }

  /** Набор программы с кодом и мир, отвечающий на чтения. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(LearningTestSet.codes());
    this.answerStreams(kit);
    this.answerOwn(kit);
    kit.ucs.answer(GetMyCampaignsUcDef, () => ok([...this.campaigns]));
    this.answerProgram(kit);
    this.answerCompletion(kit);
    this.answerSession(kit);
    this.answerUsers(kit);
    return kit;
  }

  private answerStreams(kit: RuntimeKit): void {
    kit.ucs.answer(GetStreamUcDef, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const stream = this.streams.get(id);
      return stream === undefined
        ? refuse(StreamErrors.NOT_FOUND.make({ streamId: id }))
        : ok(stream);
    });
    kit.ucs.answer(GetStudentInStreamUcDef, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const record = this.records.get(id);
      if (record === undefined || this.viewerRecord === 'none') return ok({});
      if (this.viewerRecord === 'other') {
        return ok({
          student: {
            ...this.student(record, id),
            uuid: OTHER_RECORD,
            userId: VIEWER,
          },
        });
      }
      return ok({ student: this.student(record, id) });
    });
  }

  /** `listOwnStudents`: записи человека как есть, поток — если он есть в мире записи. */
  private answerOwn(kit: RuntimeKit): void {
    kit.ucs.answer(ListOwnStudentsUcDef, () =>
      ok(
        this.own.map(({ seed, student, stream }) => ({
          student,
          ...(stream === undefined ? {} : { stream }),
          ...(seed.returnAskedAt === undefined
            ? {}
            : { returnAskedAt: seed.returnAskedAt }),
        })),
      ),
    );
  }

  private answerProgram(kit: RuntimeKit): void {
    kit.ucs.answer(GetStudentProgressUcDef, (call) => {
      const id = (call.input as { studentId: string }).studentId;
      const own = this.own.find((entry) => entry.student.uuid === id);
      if (own !== undefined) {
        if (own.seed.progress === false) return ok({ student: own.student });
        const tree = own.seed.tree ?? PROGRAM_TREE;
        return ok({
          student: own.student,
          progress: {
            module: moduleProgress(tree),
            ...progressCard(tree, NO_PACE, NO_SESSIONS, ON_TRACK),
            standing: 'on_track' as const,
            tree,
            pause: own.seed.pause ?? pauseOf(own.student.session),
            awaitsOutcome:
              own.seed.awaitsOutcome ??
              awaitsOutcomeOf(own.student.inProgress, tree),
            ...(own.seed.awaitsOutcomeSince === undefined
              ? {}
              : { awaitsOutcomeSince: own.seed.awaitsOutcomeSince }),
          },
        });
      }
      const entry = [...this.records][0];
      if (
        this.tree === undefined ||
        id !== STUDENT_RECORD ||
        entry === undefined
      ) {
        return refuse(StudentErrors.NOT_FOUND.make());
      }
      const student = this.student(entry[1], entry[0]);
      if (this.progressGone) return ok({ student });
      return ok({
        student,
        progress: {
          module: moduleProgress(this.tree),
          ...progressCard(this.tree, this.pace, this.sessions, this.watch),
          standing: 'on_track' as const,
          tree: this.tree,
          pause: this.pause ?? pauseOf(this.session),
          ...(this.days === undefined ? {} : { days: this.days }),
          awaitsOutcome:
            this.awaitsOutcome ??
            awaitsOutcomeOf(student.inProgress, this.tree),
        },
      });
    });
    kit.ucs.answer(GetStreamLessonStepsUcDef, (call) => {
      const input = call.input as { lessonIds: readonly string[] };
      const byLesson: OutputOf<typeof GetStreamLessonStepsUcDef> = {};
      for (const item of PROGRAM_SNAPSHOT.flatMap((p) => p.lessons)) {
        if (!input.lessonIds.includes(item.lessonId)) continue;
        byLesson[item.lessonId] = item.stepIds.map((id) => {
          const n = Number(id.slice(-4));
          const seed = PROGRAM_STEPS[n];
          return {
            uuid: id,
            description: seed?.title ?? '',
            status: seed?.status ?? 'published',
          };
        });
      }
      return ok(byLesson);
    });
    kit.ucs.answer(GetStreamStepUcDef, (call) => {
      const id = (call.input as { stepId: string }).stepId;
      if (this.refusedSteps.has(id)) {
        return refuse(
          CoreErrors.ACCESS_DENIED.make({
            rule: 'canReadStep',
            denyMessage: 'Нет',
          }),
        );
      }
      const n = Number(id.slice(-4));
      return PROGRAM_STEPS[n] === undefined
        ? refuse(StepErrors.NOT_FOUND.make({ stepId: id }))
        : ok(stepView(n));
    });
  }

  /** `getUsersByIds`: профили известных людей по порядку входа, прочие пропущены. */
  private answerUsers(kit: RuntimeKit): void {
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return ok(
        ids.flatMap((id) => {
          const name = this.people.get(id);
          return name === undefined
            ? []
            : [
                {
                  uuid: id,
                  name,
                  telegramId: 4_000_000_200,
                  roles: ['GUEST'],
                  createdAt: T0,
                  updatedAt: T0,
                  version: 1,
                },
              ];
        }),
      );
    });
  }

  /** Команды занятия: успех по умолчанию, отказ — `withSessionRefusal`. */
  private answerSession(kit: RuntimeKit): void {
    const answer =
      <T>(value: T) =>
      () =>
        this.sessionRefusal === undefined
          ? ok(value)
          : refuse(this.sessionRefusal);
    const closed =
      this.closedElsewhere === undefined
        ? {}
        : {
            closedElsewhere: {
              streamId: this.closedElsewhere,
              startedAt: SESSION_AT - 85 * 60_000,
              endedAt: SESSION_AT,
              durationMinutes: 85,
              steps: 4,
            },
          };
    const ended =
      this.pauseEnded === undefined
        ? {}
        : { pauseEnded: { lastDay: this.pauseEnded } };
    kit.ucs.answer(
      StartSessionUcDef,
      answer({ startedAt: SESSION_AT, reused: false, ...closed, ...ended }),
    );
    kit.ucs.answer(
      EndSessionUcDef,
      answer({
        startedAt: SESSION_AT - 85 * 60_000,
        endedAt: SESSION_AT,
        durationMinutes: 85,
        steps: 4,
      }),
    );
    kit.ucs.answer(
      ReturnSessionUcDef,
      answer({ idleMinutes: 60, ...closed, ...ended }),
    );
  }

  /** Результат `completeStep`; ответ не задан тестом — бросок, а не молчаливый успех. */
  private answerCompletion(kit: RuntimeKit): void {
    kit.ucs.answer(CompleteStepUcDef, () => {
      if (this.completionRefusal !== undefined) {
        return refuse(this.completionRefusal);
      }
      if (this.completion === undefined) {
        throw new Error('мир: ответ completeStep не задан');
      }
      return ok(this.completion);
    });
  }

  private student(record: WorldRecord, id: string) {
    const status: StudentStatus =
      record.state === 'closed'
        ? 'abandoned'
        : record.state === 'active'
          ? 'active'
          : record.state;
    const live = status === 'active';
    return {
      uuid: STUDENT_RECORD,
      streamId: id,
      userId: record.userId,
      enrolledAt: T0,
      status,
      currentStepId: '00000000-0000-4000-8000-0000000e0002',
      steps: [],
      createdAt: T0,
      updatedAt: T0,
      version: 1,
      outcome: {
        category: live
          ? ('in_progress' as const)
          : status === 'abandoned'
            ? ('abandoned' as const)
            : ('completed' as const),
        signs: [...this.signs],
      },
      inProgress: live,
      enrolled: false,
      neverStarted: false,
      passed: status === 'advanced',
      session: this.session,
    };
  }
}

/** Аудитория программы: ментор потока, его студент, гость и посторонний. */
export type ProgramAudience = 'mentor' | 'student' | 'guest' | 'outsider';

/** Субъект каждой аудитории; посторонний учится в потоке 2, а не в потоке 1. */
export const PROGRAM_SUBJECTS: Readonly<Record<ProgramAudience, string>> = {
  mentor: MENTOR,
  student: STUDENT,
  guest: VIEWER,
  outsider: OUTSIDER,
};

/**
 * Мир программы потока 1 для аудитории: у ментора права управления, у студента
 * живая запись с деревом `PROGRAM_TREE`, гость и посторонний — без записи
 * в этом потоке. Возвращает мир — его можно донастроить до `kit()`.
 */
export const programWorld = (audience: ProgramAudience): LearningWorld => {
  const world = new LearningWorld().withProgram(
    audience === 'mentor' ? { canManage: true } : {},
  );
  if (audience === 'student') {
    world.withRecord(STUDENT, streamId(1)).withTree();
  }
  if (audience === 'outsider') {
    world.withStream(streamOf(2)).withRecord(OUTSIDER, streamId(2));
  }
  return world;
};
