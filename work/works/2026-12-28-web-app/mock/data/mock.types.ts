/**
 * Форма выдуманных данных макета. Чистый TypeScript, без фреймворка.
 *
 * Здесь факты, а не строки экрана: «начал в 19:05», а не «2 часа назад».
 * Все сроки считаются от `MockData.now`, часы компьютера макет не читает.
 * Слова статусов — из домена школы (`platform/domain/src/stream`).
 */

/** Момент с часовым поясом: `2026-12-16T21:10:00+05:00`. */
export type Moment = string;
/** День по календарю школы: `2026-12-16`. */
export type Day = string;
/** Короткий читаемый ключ, а не uuid: `timur`, `stream-core-7`. */
export type Id = string;

/**
 * Ответ другого приложения. «Не получено» и «нет» — разные значения:
 * `received: false` — на экране «данные не получены»; пустой список или
 * `null` внутри `value` — данных действительно нет.
 */
export type Received<T> =
  | { readonly received: true; readonly value: T }
  | { readonly received: false };

export type MockData = {
  /** Единственное «сегодня» макета. */
  readonly now: Moment;
  /** Часовой пояс школы. */
  readonly schoolTimeZone: string;
  readonly people: readonly Person[];
  readonly modules: readonly ModuleInfo[];
  readonly streams: readonly Stream[];
  readonly records: readonly StudentRecord[];
  readonly requests: readonly EnrollmentRequest[];
  readonly tasks: readonly Task[];
  readonly reviews: readonly Review[];
  readonly personPages: readonly PersonPage[];
};

// --- Люди ---

export type Person = {
  readonly id: Id;
  readonly name: string;
  /** Часовой пояс человека (IANA); у Тимура не совпадает со школой. */
  readonly timeZone: string;
  /** О себе своими словами; `null` — не заполнено. */
  readonly about: string | null;
  /** Профиль в школе есть; у гостя — нет. */
  readonly hasProfile: boolean;
};

// --- Программа ---

export type ModuleInfo = {
  readonly id: Id;
  readonly title: string;
  readonly description: string;
  readonly goal: string;
  readonly result: string;
  readonly projects: readonly Project[];
};

export type Project = {
  readonly id: Id;
  readonly title: string;
  readonly goal: string;
  readonly result: string;
  readonly lessons: readonly Lesson[];
};

export type Lesson = {
  readonly id: Id;
  readonly title: string;
  readonly estimatedMinutes: number;
  readonly steps: readonly Step[];
};

export type Step = {
  readonly id: Id;
  readonly title: string;
  readonly kind: 'text' | 'code';
  /** Markdown шага; `null` — в макет не взят: урок в сценариях не открывают. */
  readonly content: string | null;
};

// --- Поток ---

export type Stream = {
  readonly id: Id;
  readonly title: string;
  readonly moduleId: Id;
  readonly mentorId: Id;
  readonly captainId: Id | null;
  /** Набор, идёт, завершён. */
  readonly status: 'enrolling' | 'running' | 'finished';
  readonly startsOn: Day;
  /** `null` — поток ещё не завершён. */
  readonly finishedOn: Day | null;
  /** Дней без занятий до записи «перестал учиться». */
  readonly idleTermDays: number;
};

// --- Запись студента в потоке ---

export type ModuleOutcome = 'advanced' | 'not_advanced' | 'unfinished';

export type RecordStatus = 'enrolled' | 'active' | 'abandoned' | ModuleOutcome;

/** Как идёт учёба. Считает школа, экран не пересчитывает. */
export type Standing =
  | 'critical'
  | 'awaiting_outcome'
  | 'lagging'
  | 'on_track'
  | 'paused';

export type StudentRecord = {
  readonly id: Id;
  readonly personId: Id;
  readonly streamId: Id;
  readonly status: RecordStatus;
  readonly enrolledAt: Moment;
  /** `null` — учёба кончилась: ушёл или есть итог. */
  readonly standing: Standing | null;
  /** Последнее действие в учёбе, а не конец занятия; `null` — ещё не начинал. */
  readonly lastStudiedAt: Moment | null;
  /**
   * Шаг, на котором человек сейчас. `null` — программа пройдена. Всё до этого
   * шага пройдено: счёт шагов, уроков и проектов выводится отсюда.
   */
  readonly currentStepId: Id | null;
  /** Занятия от старых к новым; у второстепенных людей — только последние. */
  readonly sessions: readonly StudySession[];
  readonly pauses: readonly StudyPause[];
  /** Сроки простоя; `null` — простоя нет или учёба на паузе. */
  readonly idle: IdleTerms | null;
  /** `null` — человек не уходил. */
  readonly left: LeftDetails | null;
  /** `null` — итога ещё нет. */
  readonly outcome: OutcomeDetails | null;
};

export type StudySession = {
  readonly id: Id;
  readonly startedAt: Moment;
  /** `null` — занятие идёт сейчас. */
  readonly closed: SessionClosing | null;
  /** Пройденные шаги по порядку, с моментом «Выполнено». */
  readonly completed: readonly CompletedStep[];
};

export type SessionClosing =
  | { readonly by: 'self' | 'program_end'; readonly at: Moment }
  /**
   * Час без действий. `at` — последнее действие, как в домене: час ожидания в
   * занятие не входит. Закрылось через час после `at`; до `returnUntil` (ещё
   * три часа) занятие можно вернуть.
   */
  | { readonly by: 'timer'; readonly at: Moment; readonly returnUntil: Moment };

export type CompletedStep = { readonly stepId: Id; readonly at: Moment };

export type StudyPause = {
  readonly takenAt: Moment;
  readonly lastDay: Day;
  /** `null` — идёт. Кончилась сроком, занятием, уходом или итогом. */
  readonly ended: {
    readonly at: Moment;
    readonly by: 'term' | 'study' | 'left' | 'outcome';
  } | null;
};

export type IdleTerms = {
  /** Полных дней без занятий на `now`. */
  readonly days: number;
  /** Когда студенту открыта задача «Учёба стоит»; `null` — ещё нет. */
  readonly studentToldAt: Moment | null;
  /** Когда ментору открыта задача «не занимается»; `null` — ещё нет. */
  readonly mentorToldAt: Moment | null;
  /** День, когда школа запишет, что человек перестал учиться. */
  readonly lapsesOn: Day;
};

export type LeftDetails = {
  readonly at: Moment;
  /** Сам или по сроку без занятий; ментор учёбу не заканчивает (D-OS-23). */
  readonly cause: 'voluntary' | 'inactivity';
  /** Слова ушедшего; школа их пока не спрашивает, поэтому везде `null`. */
  readonly reason: string | null;
};

export type OutcomeDetails = {
  readonly at: Moment;
  /** Ментор, поставивший итог. */
  readonly byId: Id;
  /** Чего хочет дальше; `null` — ещё не ответил. */
  readonly nextPreference: 'wants_next' | 'wants_repeat' | 'undecided' | null;
};

// --- Заявка ---

export type EnrollmentRequest = {
  readonly id: Id;
  readonly personId: Id;
  readonly streamId: Id;
  readonly requestedAt: Moment;
  readonly state:
    | { readonly status: 'requested' }
    | {
        readonly status: 'declined';
        readonly at: Moment;
        readonly reason: string;
      };
  /** Анкета курса; `null` — не заполнена. */
  readonly questionnaire: readonly QuestionnaireAnswer[] | null;
};

export type QuestionnaireAnswer = {
  readonly question: string;
  readonly answer: string;
};

// --- Задачи ---

type TaskBase = {
  readonly id: Id;
  /** Кого ждёт задача. */
  readonly assigneeId: Id;
  readonly openedAt: Moment;
};

/** Открытые задачи. Нет задач у человека — их нет в списке. */
export type Task = TaskBase &
  (
    | { readonly kind: 'enrollment-request'; readonly requestId: Id }
    | { readonly kind: 'outcome-due'; readonly recordId: Id }
    | { readonly kind: 'student-idle'; readonly recordId: Id }
    | {
        readonly kind: 'return-request';
        readonly recordId: Id;
        /** Слова студента; школа их пока не спрашивает, поэтому везде `null`. */
        readonly message: string | null;
      }
    | { readonly kind: 'study-stalled'; readonly recordId: Id }
  );

// --- Отзывы ---

export type Review = {
  readonly id: Id;
  readonly authorId: Id;
  readonly subjectId: Id;
  readonly streamId: Id;
  readonly direction:
    | 'student_about_student'
    | 'student_about_mentor'
    | 'mentor_about_student';
  readonly at: Moment;
  readonly text: string;
};

// --- Страница человека в users ---

/**
 * Страницу рисует users, карточки отдают приложения. Одного человека кладём
 * несколько раз: всё получено, школа не отвечает, получена часть.
 */
export type PersonPage = {
  readonly id: 'all-received' | 'school-silent' | 'part-missing';
  readonly personId: Id;
  readonly school: Received<SchoolCard>;
  readonly polis: Received<PolisCard>;
  readonly dev: Received<DevCard>;
};

/** Содержание — школы; участие и итоги школа берёт у polis. */
export type SchoolCard = {
  readonly reviewIds: readonly Id[];
  readonly lastStudiedAt: Moment | null;
  readonly studies: Received<readonly SchoolStudy[]>;
};

export type SchoolStudy = {
  readonly recordId: Id;
  readonly streamId: Id;
  readonly status: RecordStatus;
};

export type PolisCard = {
  readonly memberships: readonly PolisMembership[];
};

/** Полис — поток школы; цель — учебный проект; задача — урок. */
export type PolisMembership = {
  readonly streamId: Id;
  readonly role: 'member' | 'organizer';
  readonly goalsDone: number;
  readonly goalsTotal: number;
  readonly lessonsDone: number;
  readonly lessonsTotal: number;
};

/** Пример: состав карточки с проектом dev не согласован. */
export type DevCard = {
  readonly helpedWith: readonly {
    readonly title: string;
    readonly at: Moment;
  }[];
};
