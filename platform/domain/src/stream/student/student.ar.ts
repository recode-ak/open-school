import {
  Aggregate,
  AggregateDef,
  type ErrorOf,
  type ErrorsOf,
  type EventsOf,
  F,
  ok,
  type RejectOf,
  type Result,
  type Timestamp,
} from 'dmg-core';
import * as v from 'valibot';
import type { SchoolDay } from '../school-day';
import { KEEP_PRESET_DAYS } from '../study-term';
import { StudentErrors } from './student.errors';
import { StudentEvents } from './student.events';
import {
  MEMBER_STATUSES,
  MODULE_OUTCOMES,
  type ModuleOutcome,
  type StudentNoticeKind,
  StudentState,
  type StudyPause,
  type StudyPauseEnding,
} from './student.state';
import {
  type IdleState,
  INACTIVITY_SWEEP_AT,
  type InactivityFacts,
  type KeepEnds,
  LAPSE_STEP_DAYS,
  type LapseOutlook,
  MINUTE_MS,
  type ModuleSign,
  type OutcomeCategory,
  OutcomeCategoryVo,
  type OutcomeSign,
  OutcomeSignVo,
  REPORT_AFTER_DAYS,
  REPORT_AFTER_PAUSE_DAYS,
  SESSION_IDLE_MINUTES,
  SESSION_RETURN_WINDOW_MINUTES,
  type SessionStats,
  type SessionSummary,
  type StalledSweep,
  type StudentEntry,
  WARN_AFTER_DAYS,
} from './student.types';
import { StudyPauses } from './study-pauses';
import type {
  PauseEnded,
  PauseEnds,
  PauseMentorDays,
  PauseMentorTold,
  PauseNoneReason,
  PauseRefusal,
  PauseRequest,
  PauseState,
  PauseTaken,
  SessionReturned,
  SessionStarted,
} from './study-pauses.types';
import { StudySessionLog, StudySessionViewVo } from './study-session-log';

const {
  ALREADY_KEPT,
  AWAITS_OUTCOME,
  IDLE_RESUMED,
  LAPSE_NOT_DUE,
  NOT_ABANDONED,
  NOT_ENROLLED,
  NOT_STUDYING,
  NOT_COMPLETABLE,
  NOT_COMPLETED,
  ON_PAUSE,
  NEXT_NOT_ALLOWED,
  NOTHING_TO_RETURN,
  PAUSE_CHANGED,
  PAUSE_TOO_LONG,
  REQUEST_NOT_PENDING,
  RETURN_EXPIRED,
  SESSION_NOT_OPEN,
  SESSION_REQUIRED,
  SESSION_RUNNING,
  SESSION_SUPERSEDED,
  STEP_ALREADY_ISSUED,
  STEP_NOT_CURRENT,
  STEP_NOT_ISSUED,
  STUDY_CLOSED,
  STREAM_NOT_STARTED,
} = StudentErrors;

export const StudentArDef = AggregateDef.define({
  name: 'student',
  label: 'Студент',
  description:
    'Участие пользователя в потоке: зачисление или заявка в идущий поток, прохождение шагов модуля и исход (пройден, пройден, но не освоен, не пройден или ушёл).',
  state: StudentState,
  statuses: {
    enrolled: { label: 'Зачислен' },
    active: { label: 'Учится' },
    abandoned: { label: 'Ушёл' },
    advanced: { label: 'Пройден' },
    not_advanced: { label: 'Пройден, но не освоен' },
    unfinished: { label: 'Не пройден' },
    requested: { label: 'Заявка' },
    declined: { label: 'Заявка отклонена' },
  },
  transitions: {
    approve: {
      from: ['requested'],
      to: 'active',
      rejects: {
        enrolled: REQUEST_NOT_PENDING,
        active: REQUEST_NOT_PENDING,
        abandoned: REQUEST_NOT_PENDING,
        advanced: REQUEST_NOT_PENDING,
        not_advanced: REQUEST_NOT_PENDING,
        unfinished: REQUEST_NOT_PENDING,
        declined: REQUEST_NOT_PENDING,
      },
    },
    decline: {
      from: ['requested'],
      to: 'declined',
      rejects: {
        enrolled: REQUEST_NOT_PENDING,
        active: REQUEST_NOT_PENDING,
        abandoned: REQUEST_NOT_PENDING,
        advanced: REQUEST_NOT_PENDING,
        not_advanced: REQUEST_NOT_PENDING,
        unfinished: REQUEST_NOT_PENDING,
        declined: REQUEST_NOT_PENDING,
      },
    },
    activate: {
      from: ['enrolled'],
      to: 'active',
      rejects: {
        active: NOT_ENROLLED,
        abandoned: NOT_ENROLLED,
        advanced: NOT_ENROLLED,
        not_advanced: NOT_ENROLLED,
        unfinished: NOT_ENROLLED,
        requested: NOT_ENROLLED,
        declined: NOT_ENROLLED,
      },
    },
    drop: {
      from: ['enrolled', 'active'],
      to: 'abandoned',
      rejects: {
        abandoned: NOT_STUDYING,
        advanced: NOT_STUDYING,
        not_advanced: NOT_STUDYING,
        unfinished: NOT_STUDYING,
        requested: NOT_STUDYING,
        declined: NOT_STUDYING,
      },
    },
    abandon: {
      from: ['active'],
      to: 'abandoned',
      rejects: {
        enrolled: NOT_STUDYING,
        abandoned: NOT_STUDYING,
        advanced: NOT_STUDYING,
        not_advanced: NOT_STUDYING,
        unfinished: NOT_STUDYING,
        requested: NOT_STUDYING,
        declined: NOT_STUDYING,
      },
    },
    reinstate: {
      from: ['abandoned'],
      to: 'active',
      rejects: {
        enrolled: NOT_ABANDONED,
        active: NOT_ABANDONED,
        advanced: NOT_ABANDONED,
        not_advanced: NOT_ABANDONED,
        unfinished: NOT_ABANDONED,
        requested: NOT_ABANDONED,
        declined: NOT_ABANDONED,
      },
    },
    advance: {
      from: ['active', 'advanced', 'not_advanced', 'unfinished'],
      to: 'advanced',
      rejects: {
        enrolled: NOT_COMPLETABLE,
        abandoned: NOT_COMPLETABLE,
        requested: NOT_COMPLETABLE,
        declined: NOT_COMPLETABLE,
      },
    },
    notAdvance: {
      from: ['active', 'advanced', 'not_advanced', 'unfinished'],
      to: 'not_advanced',
      rejects: {
        enrolled: NOT_COMPLETABLE,
        abandoned: NOT_COMPLETABLE,
        requested: NOT_COMPLETABLE,
        declined: NOT_COMPLETABLE,
      },
    },
    markUnfinished: {
      from: ['active', 'advanced', 'not_advanced', 'unfinished'],
      to: 'unfinished',
      rejects: {
        enrolled: NOT_COMPLETABLE,
        abandoned: NOT_COMPLETABLE,
        requested: NOT_COMPLETABLE,
        declined: NOT_COMPLETABLE,
      },
    },
  },
  events: StudentEvents,
  errors: StudentErrors,
});

export type StudentError = ErrorsOf<typeof StudentArDef>;
type StudentEvent = EventsOf<typeof StudentArDef>;
/** Исход модуля → переход, который его ставит. */
const OUTCOME_TRANSITIONS = {
  advanced: 'advance',
  not_advanced: 'notAdvance',
  unfinished: 'markUnfinished',
} as const satisfies Record<
  ModuleOutcome,
  keyof typeof StudentArDef.transitions
>;
type OutcomeTransition = (typeof OUTCOME_TRANSITIONS)[ModuleOutcome];
/** Знак исхода модуля (`outcomeSigns`). */
const OUTCOME_SIGNS = {
  advanced: 'passed',
  not_advanced: 'not_mastered',
  unfinished: 'unfinished',
} as const satisfies Record<ModuleOutcome, ModuleSign>;
/** Пожелание выпускника о следующем шаге обучения. */
type NextPreference = NonNullable<
  StudentState['completionDetails']
>['nextPreference'];

/**
 * Студент наружу: state без отметок простоя, решения «Напомнить позже»,
 * предупреждений о записи, сырых занятий и пауз (паузы — в чтениях
 * прогресса и простоя) плюс ответы вопросов агрегата.
 * Клиенты не разбирают `status` и занятия сами.
 */
export const StudentView = v.pipe(
  v.object({
    ...v.omit(StudentState, [
      'notices',
      'mentorKeep',
      'lapseWarnings',
      'alumniReview',
      'studySessions',
      'pauses',
    ]).entries,
    session: StudySessionViewVo,
    outcome: v.pipe(
      v.object({
        category: OutcomeCategoryVo,
        signs: v.pipe(
          v.array(OutcomeSignVo),
          v.description('Признаки исхода: завершения или ухода'),
        ),
      }),
      v.description('Категория и признаки исхода студента'),
    ),
    inProgress: F.boolean('студент учится или только зачислен'),
    enrolled: F.boolean('студент зачислен и ещё не начал учиться'),
    neverStarted: F.boolean('выбывший студент не завершил ни одного шага'),
    passed: F.boolean('студент прошёл модуль (advanced)'),
  }),
  v.description('Студент потока: запись, исход и ответы вопросов агрегата'),
);

export type StudentView = v.InferOutput<typeof StudentView>;

/**
 * Вход создания записи: идентификаторы, шаг `firstStepId` — первый шаг
 * потока, `entry` — вид входа, который выбрал поток.
 */
export type CreateStudent = {
  readonly uuid: string;
  readonly streamId: string;
  readonly userId: string;
  readonly moduleId: string;
  readonly firstStepId: string;
  readonly entry: StudentEntry;
};

/** Причина «паузу взять нельзя» → отказ `takePause`; `no_left` — `PAUSE_TOO_LONG` с остатком. */
const PAUSE_BLOCKS = {
  not_studying: NOT_STUDYING,
  not_started: STREAM_NOT_STARTED,
  awaits_outcome: AWAITS_OUTCOME,
  session: SESSION_RUNNING,
} as const satisfies Partial<Record<PauseNoneReason, unknown>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Отказы «Напомнить позже» по порядку (`StudentAr.keepRefusal`). */
type KeepError =
  | ErrorOf<typeof NOT_STUDYING>
  | ErrorOf<typeof AWAITS_OUTCOME>
  | ErrorOf<typeof ON_PAUSE>
  | ErrorOf<typeof IDLE_RESUMED>
  | ErrorOf<typeof ALREADY_KEPT>;

/**
 * Что обходу пора сделать с цепочкой срока без занятий: предупредить
 * студента, предупредить ментора или тихо снять недействительные
 * предупреждения. Варианты взаимоисключающие.
 */
type LapseStep = 'student' | 'mentor' | 'reset';

/**
 * Ответ правила обхода: дни простоя, отметки 3/7, шаг цепочки срока и конец
 * паузы — `close` (истёкшая незакрытая пауза) и `pauseEnd` (её конец даёт
 * дело студенту).
 */
type DueNotices = {
  readonly days: number;
  readonly student: boolean;
  readonly mentor: boolean;
  readonly lapse?: LapseStep;
  readonly close?: StudyPause;
  readonly pauseEnd: boolean;
  /** Обходу есть что делать: отметка, шаг цепочки или закрытие паузы. */
  readonly pending: boolean;
};

/**
 * Агрегат Student — запись пользователя на потоке: выдача и завершение шагов,
 * занятия, исход и простой (отметки обхода, «Напомнить позже»). Вопросы о занятиях —
 * `StudySessionLog`; меняет занятия только агрегат.
 *
 * Жизненный цикл — в `StudentArDef.transitions`. Правила зачисления,
 * затрагивающие поток и другие записи пользователя, — `StudentRules` (D-40).
 */
export class StudentAr extends Aggregate<typeof StudentArDef, StudentView> {
  private constructor(state: StudentState, events?: readonly StudentEvent[]) {
    super(StudentArDef, state, events);
  }

  /**
   * Вход в поток: в набор — студент `enrolled` и событие `enrolled`, в идущий
   * поток — заявка `requested` и событие `requested`. Вид входа выбирает поток
   * (`StreamAr.entry()`), агрегат его не знает. Шагов нет, текущий — первый,
   * `enrolledAt` — момент входа; первый шаг заявки не окончательный —
   * `approve` берёт первый шаг снимка на момент одобрения.
   */
  static create(input: CreateStudent, at: Timestamp): Result<StudentAr, never> {
    const { uuid, streamId, userId, moduleId, firstStepId, entry } = input;
    const enrolled = entry === 'enrollment';
    const state: StudentState = {
      ...StudentAr.newState(uuid, at),
      streamId,
      userId,
      enrolledAt: at,
      status: enrolled ? 'enrolled' : 'requested',
      currentStepId: firstStepId,
      steps: [],
    };
    const event = enrolled
      ? StudentEvents.enrolled.make({
          studentId: uuid,
          userId,
          streamId,
          moduleId,
        })
      : StudentEvents.requested.make({ studentId: uuid, userId, streamId });
    return ok(new StudentAr(state, [event]));
  }

  /** Восстановление из хранилища — запись разобрана `StudentArDef.state`. */
  static restore(snapshot: StudentState): StudentAr {
    return new StudentAr(snapshot);
  }

  // ── Вопросы ──

  /** Принадлежит ли запись пользователю. */
  isOwnedBy(userId: string): boolean {
    return this.state.userId === userId;
  }

  /** Относится ли запись к потоку. */
  belongsToStream(streamId: string): boolean {
    return this.state.streamId === streamId;
  }

  /**
   * Категория исхода: завершил / забросил / учится / заявка ждёт / заявка
   * отклонена. Единственная точка знания «статус → категория».
   */
  outcomeCategory(): OutcomeCategory {
    switch (this.state.status) {
      case 'advanced':
      case 'not_advanced':
      case 'unfinished':
        return 'completed';
      case 'abandoned':
        return 'abandoned';
      case 'enrolled':
      case 'active':
        return 'in_progress';
      case 'requested':
        return 'requested';
      case 'declined':
        return 'declined';
    }
  }

  /** Запись «живая»: учится или только зачислен. */
  isInProgress(): boolean {
    return this.outcomeCategory() === 'in_progress';
  }

  /** Зачислен и ещё не начал учиться. */
  isEnrolled(): boolean {
    return this.state.status === 'enrolled';
  }

  /**
   * Учится: поток запущен и запись получила первый шаг (`active`).
   * Зачисленный ещё ждёт запуска; в потоке без шагов запуск его не меняет.
   */
  isLearning(): boolean {
    return this.state.status === 'active';
  }

  /** Заявка в идущий поток ждёт решения ментора. */
  isRequested(): boolean {
    return this.outcomeCategory() === 'requested';
  }

  /** Запись участника потока: заявка и отклонённая заявка — не участники. */
  isMember(): boolean {
    return MEMBER_STATUSES.some((status) => status === this.state.status);
  }

  /**
   * Поток не ждёт записи (инвариант завершения потока): завершил, ушёл или
   * заявка отклонена. Ждущая заявка не терминальна — по ней нужно решение.
   */
  isTerminal(): boolean {
    return !this.isInProgress() && !this.isRequested();
  }

  /** Модуль пройден (`advanced`) — основание записи на следующий; остальные исходы — нет. */
  isPassed(): boolean {
    return this.state.status === 'advanced';
  }

  /** Запись завершена (любой исход модуля) — выпускник потока. */
  isGraduate(): boolean {
    return this.outcomeCategory() === 'completed';
  }

  /**
   * Держит ли запись основание выпускника: завершена и организатор не
   * убрал её при пересмотре. Смысл `isGraduate()` не меняется: «убрано» — про
   * группу, а не про исход учёбы.
   */
  holdsAlumniBasis(): boolean {
    return this.isGraduate() && this.state.alumniReview?.decision !== 'removed';
  }

  /**
   * Хочет продолжить занятия: запись держит основание выпускника и
   * выбор «дальше» или «повторить». «Дальше» бывает только у `advanced` — это
   * решает `choosePreference`, вопрос читает уже записанное.
   */
  wantsToContinue(): boolean {
    const preference = this.state.completionDetails?.nextPreference;
    return (
      this.holdsAlumniBasis() &&
      (preference === 'wants_next' || preference === 'wants_repeat')
    );
  }

  /**
   * Момент выпуска: `completedAt` записи; у записей до появления поля —
   * `updatedAt`. Незавершённая запись — `undefined`.
   */
  graduatedAt(): Timestamp | undefined {
    if (!this.isGraduate()) return undefined;
    return this.state.completedAt ?? this.state.updatedAt;
  }

  /**
   * Конец участия: у завершённой — момент выпуска (`graduatedAt`), у
   * ушедшей — `updatedAt`. Дата ухода не хранится, поэтому приблизительная:
   * после ухода запись меняет только `reinstate`, а он делает её живой.
   * Живая запись и не участник — `undefined`.
   */
  endedAt(): Timestamp | undefined {
    switch (this.outcomeCategory()) {
      case 'completed':
        return this.graduatedAt();
      case 'abandoned':
        return this.state.updatedAt;
      default:
        return undefined;
    }
  }

  /**
   * Точка отсчёта срока пересмотра: выпуск или последнее «оставить»,
   * что позже. Запись без основания — `undefined`.
   */
  reviewAnchor(): Timestamp | undefined {
    if (!this.holdsAlumniBasis()) return undefined;
    const graduated = this.graduatedAt();
    const review = this.state.alumniReview;
    if (graduated === undefined) return undefined;
    return review?.decision === 'kept'
      ? Math.max(graduated, review.at)
      : graduated;
  }

  /** Шаг, на котором студент сейчас. */
  currentStepId(): string {
    return this.state.currentStepId;
  }

  /** Шаг уже выдан студенту (выдан или завершён). */
  hasIssued(stepId: string): boolean {
    return this.state.steps.some((step) => step.stepId === stepId);
  }

  /** Шаг уже завершён студентом. */
  hasCompleted(stepId: string): boolean {
    return this.state.steps.some(
      (step) => step.stepId === stepId && step.status === 'completed',
    );
  }

  /** Студенту не выдан ни один шаг (статус не важен). */
  hasNoSteps(): boolean {
    return this.state.steps.length === 0;
  }

  /** Выбывший без единого завершённого им самим шага (зачёт синхронизацией не в счёт). */
  neverStarted(): boolean {
    return (
      this.outcomeCategory() === 'abandoned' &&
      !this.ownSteps().some((step) => step.status === 'completed')
    );
  }

  /**
   * Признаки исхода: завершения — знак исхода модуля, ухода — для выбывших.
   * «Не начал» сочетается с причиной ухода.
   */
  outcomeSigns(): OutcomeSign[] {
    const { status } = this.state;
    switch (status) {
      case 'enrolled':
      case 'active':
      case 'requested':
      case 'declined':
        return [];
      case 'abandoned': {
        // Legacy-запись abandoned без abandonDetails — без признака причины;
        // запись платформы и прежние записи ментора — «перестал учиться»
        const cause = this.state.abandonDetails?.cause;
        const signs: OutcomeSign[] = [];
        if (this.neverStarted()) signs.push('never_started');
        if (cause === 'voluntary') signs.push('left_voluntarily');
        else if (cause === 'by_mentor' || cause === 'inactivity') {
          signs.push('stopped_studying');
        }
        return signs;
      }
      default:
        return [OUTCOME_SIGNS[status]];
    }
  }

  /** Знак исхода модуля у завершённой записи; иначе `undefined`. */
  moduleSign(): ModuleSign | undefined {
    const outcome = MODULE_OUTCOMES.find((it) => it === this.state.status);
    return outcome && OUTCOME_SIGNS[outcome];
  }

  /**
   * Время последней активности: максимум по своим шагам (`completedAt`,
   * иначе `issuedAt`) и последним действиям занятий; зачтённые
   * синхронизацией — не активность. `undefined` — ни шагов, ни занятий.
   */
  lastActivityAt(): Timestamp | undefined {
    let latest = this.sessions().lastActionAt();
    for (const step of this.ownSteps()) {
      const at = step.completedAt ?? step.issuedAt;
      if (latest === undefined || at > latest) latest = at;
    }
    return latest;
  }

  /**
   * Момент «программа пройдена» — поздняя отметка `completedAt` шагов записи,
   * в том числе зачтённых синхронизацией (зачёт тоже делает программу
   * пройденной). `since` дела «Пора поставить итог» у сверки и вклада;
   * ждёт ли запись итога — `StudentProgressDqs.awaitsOutcome`. Шагов с
   * отметкой нет — `undefined`.
   */
  programDoneAt(): Timestamp | undefined {
    let latest: Timestamp | undefined;
    for (const step of this.state.steps) {
      const at = step.completedAt;
      if (at !== undefined && (latest === undefined || at > latest)) {
        latest = at;
      }
    }
    return latest;
  }

  /**
   * Моменты учёбы — материал «дней занятий» и «недель» сводки: завершения
   * своих шагов и моменты занятий (`StudySessionLog.moments`). Отличие от
   * `lastActivityAt` сознательное: выдача шага — активность для отсчёта
   * бездействия, но не занятие, иначе шаг, выданный при запуске потока, дал
   * бы «день занятия» без работы. Порядок и повторы не гарантируются.
   */
  studyMoments(): Timestamp[] {
    const completions = this.ownSteps().flatMap((step) =>
      step.completedAt === undefined ? [] : [step.completedAt],
    );
    return [...completions, ...this.sessions().moments()];
  }

  /**
   * Последнее занятие — поздний из моментов учёбы (`studyMoments`). Выдача
   * шага сюда не входит, в отличие от `lastActivityAt`: шаг, выданный при
   * запуске потока, — не занятие. Моментов нет — `undefined`.
   */
  lastStudyAt(): Timestamp | undefined {
    let latest: Timestamp | undefined;
    for (const at of this.studyMoments()) {
      if (latest === undefined || at > latest) latest = at;
    }
    return latest;
  }

  /**
   * Точка отсчёта бездействия: позднее из последней активности и `activeSince`
   * (запуск потока, одобрение заявки, возврат в поток) — вернувшийся не
   * «бездействует» с давнего шага. Нет ни того, ни другого — `undefined`.
   */
  idleSince(): Timestamp | undefined {
    const last = this.lastActivityAt();
    const { activeSince } = this.state;
    if (last === undefined) return activeSince;
    return activeSince === undefined ? last : Math.max(last, activeSince);
  }

  /**
   * Время шага в мс по занятиям: сумма пересечений `[issuedAt,
   * completedAt]` с занятиями; `undefined` — шага нет, он не завершён, зачтён
   * синхронизацией или `completedAt` вне занятий.
   */
  studyTimeOf(stepId: string): number | undefined {
    const step = this.state.steps.find((record) => record.stepId === stepId);
    if (step === undefined || step.completedAt === undefined) return undefined;
    if (step.completionSource !== undefined) return undefined;
    return this.sessions().timeIn(step.issuedAt, step.completedAt);
  }

  /** Число занятий записи и доля незакрытых самим студентом. */
  sessionStats(): SessionStats {
    return this.sessions().stats();
  }

  /**
   * Открытое занятие у живой записи; таймер не важен — истёкшее закрывает
   * Job. Открытое у закрытой записи — порча данных, его не видно.
   */
  hasOpenSession(): boolean {
    return this.isInProgress() && this.sessions().open() !== undefined;
  }

  /** Пора ли Job тронуть занятие в `at`: напоминание или автозакрытие. */
  needsSessionTick(at: Timestamp): boolean {
    return this.hasOpenSession() && this.sessions().tick(at) !== undefined;
  }

  /**
   * Пора ли обходу тронуть простой: сообщить студенту или ментору,
   * предупредить о записи «перестал учиться» или снять недействительные
   * предупреждения (правило — `dueNotices`).
   */
  needsInactivityNotice(at: Timestamp, facts: InactivityFacts): boolean {
    return this.dueNotices(at, facts).pending;
  }

  /**
   * Пора ли записать «перестал учиться»: простой идёт, предупреждения
   * студенту и ментору действительны (простой не меньше срока потока) и от
   * предупреждения ментору прошло не меньше 2 полных дней.
   */
  lapseDue(at: Timestamp, facts: InactivityFacts): boolean {
    const warnings = this.validLapseWarnings(at, facts);
    return (
      this.idleGoes(at, facts) &&
      warnings?.mentorAt !== undefined &&
      this.fullDays(warnings.mentorAt, at) >= LAPSE_STEP_DAYS
    );
  }

  /**
   * Прогноз цепочки срока на момент `at`: учёба идёт (`studyGoes`) и есть
   * `idleSince()` — иначе нет. На паузе — как если бы студент не вернулся к
   * её концу (К6). Предупреждение студенту — действительное или ближайший
   * обход, когда время без занятий (без пауз) дойдёт до срока, но не раньше
   * конца идущей паузы; ментору — ближайший обход через 2 дня после
   * предупреждения (или уже было); запись — ближайший обход через 2 дня после
   * ментора. Даты — моменты обхода (`INACTIVITY_SWEEP_AT`). На паузе
   * сообщение ментору о записи падает на день, когда ментор узнает о простое
   * (`idleState.mentorLearnsAt`), если время без занятий уже дошло до срока:
   * тогда в этот день ему придёт сообщение, а не дело (`quiet`).
   */
  lapseOutlook(
    at: Timestamp,
    facts: InactivityFacts,
  ): LapseOutlook | undefined {
    const idle = this.idleMs(at);
    if (!this.studyGoes(facts) || idle === undefined) return undefined;
    const warnings = this.validLapseWarnings(at, facts);
    const step = LAPSE_STEP_DAYS * DAY_MS;
    const from = this.pauseAt(at)?.until ?? at;
    const left = Math.max(0, facts.idleTermDays * DAY_MS - idle);
    const warnAt = warnings?.studentAt ?? this.nextSweep(from + left);
    const mentorAt = warnings?.mentorAt ?? this.nextSweep(warnAt + step);
    return {
      warnAt,
      warned: warnings !== undefined,
      mentorAt,
      recordAt: this.nextSweep(mentorAt + step),
    };
  }

  /**
   * Откроет ли ближайший обход не раньше `at` дело «Учёба стоит» (студенту
   * не сообщено или пауза кончилась сроком) — тем же правилом, что обход
   * (`dueNotices`), на момент самого обхода, а не `at`: 2 дня 18 часов в 12:00
   * к обходу в 19:00 — уже 3 дня. Нет — `undefined`. Чтение для скрипта
   * проверки выпуска; своих порогов нет.
   */
  stalledSweep(
    at: Timestamp,
    facts: InactivityFacts,
  ): StalledSweep | undefined {
    const sweepAt = this.nextSweep(at);
    const due = this.dueNotices(sweepAt, facts);
    return due.student || due.pauseEnd
      ? { sweepAt, days: due.days }
      : undefined;
  }

  /**
   * Ждёт ли дело «Учёба стоит» студента: простой идёт и обход уже сообщил
   * студенту. По отметке, а не по дням: сверка раньше обхода в день порога
   * дело не заводит — «Новое дело» приносит обход.
   */
  stalledCase(facts: InactivityFacts): boolean {
    return (
      this.studyGoes(facts) &&
      this.noticedAt('inactivity_warn_student') !== undefined
    );
  }

  /**
   * Ждёт ли дело ментора «не занимается»: простой идёт, обход сообщил
   * ментору и «Напомнить позже» не глушит — решения нет, или у него есть срок и
   * отметка ментора новее решения (обход сообщил снова, когда срок вышел).
   */
  idleCase(facts: InactivityFacts): boolean {
    const mentorAt = this.noticedAt('inactivity_warn_mentor');
    if (!this.studyGoes(facts) || mentorAt === undefined) return false;
    const keep = this.state.mentorKeep;
    return (
      keep === undefined || (keep.until !== undefined && mentorAt > keep.at)
    );
  }

  /**
   * Простой на момент `at`: полные дни без пауз, ждут ли дела студента и
   * ментора, отметки обхода, решение «Напомнить позже», прогноз цепочки срока;
   * когда узнает ментор, пока ему не сообщено: на паузе — обход через 2
   * полных дня после её конца, иначе — день дела без паузы (`mentorDueAt`);
   * конец паузы простоя — одно чтение для карточек дел.
   */
  idleState(at: Timestamp, facts: InactivityFacts): IdleState {
    const studentNoticedAt = this.noticedAt('inactivity_warn_student');
    const mentorNoticedAt = this.noticedAt('inactivity_warn_mentor');
    const keep = this.state.mentorKeep;
    const lapse = this.lapseOutlook(at, facts);
    const current = this.pauseAt(at);
    const mentorLearnsAt =
      mentorNoticedAt !== undefined || !this.studyGoes(facts)
        ? undefined
        : current === undefined
          ? this.mentorDueAt(at)
          : this.nextSweep(current.until + REPORT_AFTER_PAUSE_DAYS * DAY_MS);
    const pauseInIdleUntil = this.pauseInIdle(at)?.until;
    return {
      days: this.inactiveDays(at),
      stalled: this.stalledCase(facts),
      idle: this.idleCase(facts),
      ...(studentNoticedAt === undefined ? {} : { studentNoticedAt }),
      ...(mentorNoticedAt === undefined ? {} : { mentorNoticedAt }),
      ...(keep === undefined ? {} : { keep: { ...keep } }),
      ...(lapse === undefined ? {} : { lapse }),
      ...(mentorLearnsAt === undefined ? {} : { mentorLearnsAt }),
      ...(pauseInIdleUntil === undefined ? {} : { pauseInIdleUntil }),
    };
  }

  /**
   * Состояние наружу на момент `at`: как `view()`, но окно возврата в блоке
   * `session` — только пока `at` не позже срока (граница включительно, как у
   * `returnSession`). Часов у `view()` нет (DOM-14), поэтому момент даёт UC.
   */
  viewAt(at: Timestamp): StudentView {
    return this.stateView(at);
  }

  /**
   * Состояние наружу: state без `notices`, `mentorKeep`, `lapseWarnings`,
   * `alumniReview`, `studySessions` и `pauses`, блок `session` и ответы вопросов.
   */
  override view(): StudentView {
    return this.stateView();
  }

  // ── Переходы ──

  /**
   * Активация при запуске потока: зачислен → учится; `activeSince = at` —
   * простой не старше запуска, даже если шаг выдан давно. Цепочка простоя
   * снимается тихо: у зачисленного дел простоя нет.
   */
  activate(
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, 'activate'>> {
    return this.transition('activate', at, (draft) => {
      draft.activeSince = at;
      this.clearIdle(draft);
      return ok();
    });
  }

  /**
   * Одобрение заявки: заявка → учится с первого шага `firstStepId` снимка
   * потока на момент одобрения (синхронизация могла убрать шаг заявки);
   * `activeSince` — отсчёт бездействия, событие `requestApproved`.
   */
  approve(
    firstStepId: string,
    moduleId: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, 'approve'>> {
    return this.transition('approve', at, (draft, emit) => {
      draft.currentStepId = firstStepId;
      draft.steps = [{ stepId: firstStepId, status: 'issued', issuedAt: at }];
      draft.activeSince = at;
      this.clearIdle(draft);
      emit(StudentEvents.requestApproved.make({ ...this.ref(), moduleId }));
      return ok();
    });
  }

  /**
   * Отклонение заявки: заявка → отклонена с причиной для заявителя; событие
   * `requestDeclined` несёт ту же причину.
   */
  decline(
    reason: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, 'decline'>> {
    return this.transition('decline', at, (draft, emit) => {
      draft.declineReason = reason;
      emit(StudentEvents.requestDeclined.make({ ...this.ref(), reason }));
      return ok();
    });
  }

  /**
   * Самовыход из учёбы: зачислен | учится → ушёл `{ self, voluntary }`;
   * событие `abandoned`. Открытое занятие и идущая пауза (`left`)
   * закрываются без события.
   */
  drop(at: Timestamp): Result<void, RejectOf<typeof StudentArDef, 'drop'>> {
    return this.transition('drop', at, (draft, emit) => {
      draft.abandonDetails = { who: 'self', cause: 'voluntary' };
      this.closeOnRecordEnd(draft, at);
      this.endPause(draft, at, 'left');
      emit(
        StudentEvents.abandoned.make({
          ...this.ref(),
          who: 'self',
          cause: 'voluntary',
        }),
      );
      return ok();
    });
  }

  /**
   * Возврат выбывшего: ушёл → учится с шага `resumeStepId` (его выбирает
   * вызывающий по снимку потока; нет записи шага — выдаётся в `at`). Причина
   * ухода и цепочка простоя снимаются тихо, `activeSince = at` — отсчёт
   * бездействия; событие `reinstated`.
   */
  reinstate(
    resumeStepId: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, 'reinstate'>> {
    return this.transition('reinstate', at, (draft, emit) => {
      delete draft.abandonDetails;
      this.clearIdle(draft);
      draft.activeSince = at;
      if (!this.hasIssued(resumeStepId)) {
        draft.steps.push({
          stepId: resumeStepId,
          status: 'issued',
          issuedAt: at,
        });
      }
      draft.currentStepId = resumeStepId;
      // Открытое занятие у выбывшего — порча данных (уход его закрывает); без
      // закрытия Job занятий тикал бы старое занятие вернувшегося
      this.closeOnRecordEnd(draft, at);
      emit(StudentEvents.reinstated.make(this.ref()));
      return ok();
    });
  }

  /**
   * Запись «перестал учиться» платформой (шаг обхода): учится → ушёл
   * `{ platform, inactivity }`, событие `abandoned`. Только когда пора
   * (`lapseDue`): без двух предупреждений — `LAPSE_NOT_DUE` без изменений;
   * инвариант держит агрегат, а не Job. Открытое занятие закрывается без
   * события.
   */
  recordLapse(
    at: Timestamp,
    facts: InactivityFacts,
  ): Result<
    void,
    ErrorOf<typeof LAPSE_NOT_DUE> | RejectOf<typeof StudentArDef, 'abandon'>
  > {
    if (!this.lapseDue(at, facts)) return LAPSE_NOT_DUE.err();
    return this.transition('abandon', at, (draft, emit) => {
      draft.abandonDetails = { who: 'platform', cause: 'inactivity' };
      this.closeOnRecordEnd(draft, at);
      emit(
        StudentEvents.abandoned.make({
          ...this.ref(),
          who: 'platform',
          cause: 'inactivity',
        }),
      );
      return ok();
    });
  }

  /**
   * Исход модуля: учится | уже завершил → один из трёх исходов (исход можно
   * сменить), `completedAt` — момент оценки. Первая постановка — событие
   * `completed`, смена на другой исход — `outcomeChanged` с прежним. `nextPreference`
   * сбрасывается в `undecided`; сброс выбранного «дальше»/«повторить» —
   * событием `nextPreferenceChosen`, чтобы отменилось желание прежнего выбора.
   * Открытое занятие и идущая пауза (`outcome`) закрываются без события.
   */
  complete(
    outcome: ModuleOutcome,
    moduleId: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, OutcomeTransition>> {
    // Повтор того же исхода — не смена: выбор и желание студента не трогаем
    if (outcome === this.state.status) return ok();
    // Прежний исход: у учащегося нет — это первая постановка
    const previous = MODULE_OUTCOMES.find((it) => it === this.state.status);
    const chosen = this.state.completionDetails?.nextPreference ?? 'undecided';
    return this.transition(OUTCOME_TRANSITIONS[outcome], at, (draft, emit) => {
      draft.completionDetails = { nextPreference: 'undecided' };
      draft.completedAt = at;
      this.closeOnRecordEnd(draft, at);
      this.endPause(draft, at, 'outcome');
      const ref = this.ref();
      if (previous !== undefined) {
        emit(
          StudentEvents.outcomeChanged.make({
            ...ref,
            moduleId,
            outcome,
            previousOutcome: previous,
          }),
        );
      } else {
        emit(StudentEvents.completed.make({ ...ref, moduleId, outcome }));
      }
      if (chosen !== 'undecided') {
        emit(
          StudentEvents.nextPreferenceChosen.make({
            ...ref,
            moduleId,
            preference: 'undecided',
          }),
        );
      }
      return ok();
    });
  }

  /**
   * Выбор «что дальше»: только у завершённой записи (`NOT_COMPLETED`),
   * «дальше» — только у прошедшего (`NEXT_NOT_ALLOWED`). Тот же выбор —
   * `unchanged` без записи, версии и события; иначе — запись и событие
   * `nextPreferenceChosen` с модулем потока `moduleId` (его читают пересчёт
   * оснований группы и желания: модуль записи не хранит — его даёт поток,
   * как в `complete`).
   */
  choosePreference(
    preference: NextPreference,
    moduleId: string,
    at: Timestamp,
  ): Result<
    'changed' | 'unchanged',
    ErrorOf<typeof NOT_COMPLETED> | ErrorOf<typeof NEXT_NOT_ALLOWED>
  > {
    if (!this.isGraduate()) return NOT_COMPLETED.err();
    // Завершённая запись без `isPassed()` — «не освоен» или «не пройден»
    if (!this.isPassed() && preference === 'wants_next') {
      return NEXT_NOT_ALLOWED.err();
    }
    // Запись без completionDetails (старые данные, D-36) читается как «не решил»
    const current = this.state.completionDetails?.nextPreference ?? 'undecided';
    if (current === preference) return ok('unchanged');
    return this.changeRecord(at, (draft, emit) => {
      draft.completionDetails = { nextPreference: preference };
      emit(
        StudentEvents.nextPreferenceChosen.make({
          ...this.ref(),
          moduleId,
          preference,
        }),
      );
      return ok('changed');
    });
  }

  /**
   * Уход из группы студентов школы: событие `leftGroup` через `change` —
   * версия и `updatedAt` растут, статус записи не меняется. Живые записи
   * школы выбирает вызывающий (`SchoolStudentDqs.liveIn`).
   */
  noteLeftGroup(at: Timestamp): Result<void, never> {
    return this.changeRecord(at, (_draft, emit) => {
      emit(StudentEvents.leftGroup.make(this.ref()));
      return ok();
    });
  }

  /**
   * «Оставить» при пересмотре выпускников: запись держит основание —
   * решение `kept` с моментом `at`, срок пересмотра считается от него.
   * События нет. Запись без основания (не завершена или уже убрана) —
   * `unchanged` без записи.
   */
  keepInGroup(at: Timestamp): Result<'kept' | 'unchanged', never> {
    if (!this.holdsAlumniBasis()) return ok('unchanged');
    return this.changeRecord(at, (draft) => {
      draft.alumniReview = { decision: 'kept', at };
      return ok('kept');
    });
  }

  /**
   * «Убрать» при пересмотре выпускников: запись держит основание —
   * решение `removed` с моментом `at` и событие `alumniRemoved` (по нему —
   * исключение из группы). Повтор и запись без основания — `unchanged`:
   * «убрано» окончательно для этой записи.
   */
  removeFromGroup(at: Timestamp): Result<'removed' | 'unchanged', never> {
    if (!this.holdsAlumniBasis()) return ok('unchanged');
    return this.changeRecord(at, (draft, emit) => {
      draft.alumniReview = { decision: 'removed', at };
      emit(StudentEvents.alumniRemoved.make(this.ref()));
      return ok('removed');
    });
  }

  /** Выдача шага: запись `issued`, шаг становится текущим. Повторная выдача — отказ. */
  issueStep(
    stepId: string,
    at: Timestamp,
  ): Result<void, ErrorOf<typeof STEP_ALREADY_ISSUED>> {
    if (this.hasIssued(stepId)) return STEP_ALREADY_ISSUED.err();
    return this.change(at, (draft) => {
      draft.steps.push({ stepId, status: 'issued', issuedAt: at });
      draft.currentStepId = stepId;
      return ok();
    });
  }

  /**
   * Завершение текущего шага в живом занятии и выдача следующего. Порядок
   * отказов — живость записи, занятие (и для повтора), шаг: повтор последнего
   * шага после конца программы — `SESSION_REQUIRED`; последний шаг закрывает
   * занятие `program_end`. Сбрасывает цепочку простоя (`studyResumed`).
   * @see student.ar.test.ts — describe `StudentAr.completeStep`
   */
  completeStep(
    stepId: string,
    nextStepId: string | undefined,
    at: Timestamp,
  ): Result<
    'completed' | 'already_completed' | 'finished',
    | ErrorOf<typeof STUDY_CLOSED>
    | ErrorOf<typeof SESSION_REQUIRED>
    | ErrorOf<typeof STEP_NOT_ISSUED>
    | ErrorOf<typeof STEP_NOT_CURRENT>
  > {
    if (!this.isInProgress()) return STUDY_CLOSED.err();
    const log = this.sessions();
    const live = log.live(at);
    if (live === undefined) return SESSION_REQUIRED.err();
    const record = this.state.steps.find((step) => step.stepId === stepId);
    if (record === undefined) return STEP_NOT_ISSUED.err();
    if (record.status === 'completed') return ok('already_completed');
    // `issueStep` всегда делает шаг текущим: страховка для старых записей
    if (stepId !== this.currentStepId()) return STEP_NOT_CURRENT.err();
    return this.change(at, (draft, emit) => {
      const target = draft.steps.find((step) => step.stepId === stepId);
      if (target === undefined) return STEP_NOT_ISSUED.err();
      target.status = 'completed';
      target.completedAt = at;
      this.resumeStudy(draft, emit, at);
      const touched = log.touched(live, at);
      if (nextStepId === undefined) {
        const closed = log.closed(touched, 'program_end', at);
        draft.studySessions = log.replacingLast(closed);
        const summary = StudySessionLog.of(draft).summary(closed);
        emit(StudentEvents.programFinished.make(this.ref()));
        emit(this.sessionClosed('program_end', summary));
        return ok('finished');
      }
      draft.studySessions = log.replacingLast(touched);
      const next = draft.steps.find((step) => step.stepId === nextStepId);
      if (next === undefined) {
        draft.steps.push({
          stepId: nextStepId,
          status: 'issued',
          issuedAt: at,
        });
      }
      if (next?.status !== 'completed') draft.currentStepId = nextStepId;
      return ok('completed');
    });
  }

  /**
   * Зачёт шага синхронизацией контента (F-80): запись становится
   * `completed` с пометкой `content_sync` (нет записи — создаётся). Текущий
   * шаг, отметки простоя и события не меняются; завершённый — `already_credited`.
   */
  creditStep(
    stepId: string,
    at: Timestamp,
  ): Result<'credited' | 'already_credited', never> {
    if (this.hasCompleted(stepId)) return ok('already_credited');
    return this.change(at, (draft) => {
      const target = draft.steps.find((step) => step.stepId === stepId);
      if (target === undefined) {
        draft.steps.push({
          stepId,
          status: 'completed',
          issuedAt: at,
          completedAt: at,
          completionSource: 'content_sync',
        });
      } else {
        target.status = 'completed';
        target.completedAt = at;
        target.completionSource = 'content_sync';
      }
      return ok('credited');
    });
  }

  // ── Занятие ──

  /**
   * «Начать занятие» учащегося: зачисленный ждёт запуска потока
   * (`STREAM_NOT_STARTED`). Живое занятие уже идёт — `reused`: это
   * действие, таймер и напоминания сбрасываются. Открытое с истёкшим
   * таймером (Job ещё не закрыл) закрывается по таймеру без события, и
   * открывается новое. Сбрасывает цепочку простоя и кончает идущую паузу
   * (`studyResumed`, если было что); ответ `pauseEnded` — её конец по сроку.
   */
  startSession(
    at: Timestamp,
  ): Result<
    SessionStarted,
    ErrorOf<typeof STUDY_CLOSED> | ErrorOf<typeof STREAM_NOT_STARTED>
  > {
    if (!this.isInProgress()) return STUDY_CLOSED.err();
    if (this.isEnrolled()) return STREAM_NOT_STARTED.err();
    const log = this.sessions();
    const live = log.live(at);
    const open = log.open();
    const ended = this.pauseEndedBy(at);
    return this.change(at, (draft, emit) => {
      this.resumeStudy(draft, emit, at);
      if (live !== undefined) {
        draft.studySessions = log.replacingLast(log.touched(live, at));
        return ok({ startedAt: live.startedAt, reused: true, ...ended });
      }
      const fresh = {
        startedAt: at,
        lastActionAt: at,
        idleMinutes: SESSION_IDLE_MINUTES,
      };
      draft.studySessions =
        open === undefined
          ? log.appending(fresh)
          : [...log.replacingLast(log.closed(open, 'timeout', at)), fresh];
      return ok({ startedAt: at, reused: false, ...ended });
    });
  }

  /**
   * Автосмена занятия (D-OS-15): начало занятия в другой записи человека закрывает
   * здесь открытое занятие. Живое — как `endSession` (`self`, `sessionClosed`,
   * ответ — итог); открытое с истёкшим таймером — по таймеру без события, ответ
   * `undefined`. Нет открытого или запись не живая — без изменений.
   */
  endSessionOnSwitch(at: Timestamp): Result<SessionSummary | undefined, never> {
    const log = this.sessions();
    const open = log.open();
    if (!this.isInProgress() || open === undefined) return ok(undefined);
    const live = log.live(at);
    if (live === undefined) {
      return this.change(at, (draft) => {
        draft.studySessions = log.replacingLast(
          log.closed(open, 'timeout', at),
        );
        return ok(undefined);
      });
    }
    const closed = log.closed(live, 'self', at);
    const summary = log.summary(closed);
    return this.change(at, (draft, emit) => {
      draft.studySessions = log.replacingLast(closed);
      emit(this.sessionClosed('self', summary));
      return ok(summary);
    });
  }

  /** «Закончить занятие»: живое занятие закрывает сам студент; итог и `sessionClosed`. */
  endSession(
    at: Timestamp,
  ): Result<
    SessionSummary,
    ErrorOf<typeof STUDY_CLOSED> | ErrorOf<typeof SESSION_NOT_OPEN>
  > {
    if (!this.isInProgress()) return STUDY_CLOSED.err();
    const log = this.sessions();
    const live = log.live(at);
    if (live === undefined) return SESSION_NOT_OPEN.err();
    const closed = log.closed(live, 'self', at);
    const summary = log.summary(closed);
    return this.change(at, (draft, emit) => {
      draft.studySessions = log.replacingLast(closed);
      emit(this.sessionClosed('self', summary));
      return ok(summary);
    });
  }

  /**
   * «Продолжаю» на напоминание: таймер живого занятия и напоминания
   * сбрасываются, как и цепочка простоя. Ответ — таймер занятия.
   */
  continueSession(
    at: Timestamp,
  ): Result<
    { idleMinutes: number },
    ErrorOf<typeof STUDY_CLOSED> | ErrorOf<typeof SESSION_NOT_OPEN>
  > {
    if (!this.isInProgress()) return STUDY_CLOSED.err();
    const log = this.sessions();
    const live = log.live(at);
    if (live === undefined) return SESSION_NOT_OPEN.err();
    return this.change(at, (draft, emit) => {
      draft.studySessions = log.replacingLast(log.touched(live, at));
      this.resumeStudy(draft, emit, at);
      return ok({ idleMinutes: live.idleMinutes });
    });
  }

  /**
   * Возврат последнего занятия, закрытого по таймеру (и открытого с
   * истёкшим), в окне возврата: то же занятие снова открыто, `returned`,
   * таймер заново, цепочка простоя сброшена, идущая пауза кончилась
   * (`studyResumed`; ответ `pauseEnded`). Повтор над уже возвращённым — `Ok`
   * без изменений.
   * @see student.ar.test.ts — describe `StudentAr.returnSession`
   */
  returnSession(
    at: Timestamp,
  ): Result<
    SessionReturned,
    | ErrorOf<typeof STUDY_CLOSED>
    | ErrorOf<typeof NOTHING_TO_RETURN>
    | ErrorOf<typeof RETURN_EXPIRED>
    | ErrorOf<typeof SESSION_SUPERSEDED>
  > {
    if (!this.isInProgress()) return STUDY_CLOSED.err();
    const log = this.sessions();
    const last = log.settledLast(at);
    if (last === undefined) return NOTHING_TO_RETURN.err();
    if (last.endedAt === undefined) {
      return last.returned === true
        ? ok({ idleMinutes: last.idleMinutes })
        : SESSION_SUPERSEDED.err();
    }
    if (log.returnableUntil(last) === undefined) {
      return NOTHING_TO_RETURN.err();
    }
    if (!log.canReturn(last, at)) return RETURN_EXPIRED.err();
    const ended = this.pauseEndedBy(at);
    return this.change(at, (draft, emit) => {
      draft.studySessions = log.replacingLast(log.reopened(last, at));
      this.resumeStudy(draft, emit, at);
      return ok({ idleMinutes: last.idleMinutes, ...ended });
    });
  }

  /**
   * Прогон таймера открытого занятия (Job): истёк — закрытие по таймеру и
   * `sessionTimedOut` с итогом и окном возврата; иначе — пройденное и не
   * отправленное напоминание `sessionReminder`. Нечего делать — без изменений.
   */
  tickSession(at: Timestamp): Result<void, never> {
    if (!this.hasOpenSession()) return ok();
    const log = this.sessions();
    const due = log.tick(at);
    if (due === undefined) return ok();
    return this.change(at, (draft, emit) => {
      draft.studySessions = log.replacingLast(due.session);
      if (due.kind === 'reminder') {
        emit(
          StudentEvents.sessionReminder.make({
            ...this.ref(),
            minutesLeft: due.minutesLeft,
          }),
        );
        return ok();
      }
      emit(
        StudentEvents.sessionTimedOut.make({
          ...this.ref(),
          ...log.summary(due.session),
          idleMinutes: due.session.idleMinutes,
          returnableUntil: due.returnableUntil,
          returnWindowMinutes: SESSION_RETURN_WINDOW_MINUTES,
        }),
      );
      return ok();
    });
  }

  /**
   * Обход простоя: по правилу `dueNotices` закрывает истёкшую паузу сроком
   * (её конец в простое — `pauseEnded` с последним днём школы `day`), ставит
   * отметки «сообщено» (время до минуты) и публикует `inactivityWarning`
   * студенту и `inactivityReported` ментору — по разу на простой; ментору
   * снова, когда вышел срок «Напомнить позже». Цепочка срока — там же:
   * предупреждение студенту (`lapseWarning`), ментору (`lapseReported`) или
   * тихий сброс недействительных предупреждений. Дело конца паузы и дело
   * ментору — тихо (`quiet`), если тот же обход предупредил о записи.
   * Нечего делать — без изменений.
   */
  noticeInactivity(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): Result<void, never> {
    const due = this.dueNotices(at, facts);
    if (!due.pending) return ok();
    const sentAt = Math.floor(at / MINUTE_MS) * MINUTE_MS;
    const studentAt = this.state.lapseWarnings?.studentAt ?? sentAt;
    return this.change(at, (draft, emit) => {
      const closing = draft.pauses?.at(-1);
      if (due.close !== undefined && closing !== undefined) {
        closing.ended = { at: closing.until, by: 'term' };
      }
      const sent: StudentNoticeKind[] = [];
      if (due.student || due.pauseEnd) sent.push('inactivity_warn_student');
      if (due.mentor) sent.push('inactivity_warn_mentor');
      // Отметка по виду одна: повтор ментору в срок «Напомнить позже» её заменяет
      draft.notices = [
        ...(draft.notices ?? []).filter((n) => !sent.includes(n.kind)),
        ...sent.map((kind) => ({ kind, sentAt })),
      ];
      const ids = this.ref();
      if (due.pauseEnd && due.close !== undefined) {
        emit(
          StudentEvents.pauseEnded.make({
            ...ids,
            lastDay: day.lastDayBefore(due.close.until),
            quiet: due.lapse === 'student',
          }),
        );
      }
      if (due.student) {
        emit(StudentEvents.inactivityWarning.make({ ...ids, days: due.days }));
      }
      if (due.mentor) {
        emit(
          StudentEvents.inactivityReported.make({
            ...ids,
            days: due.days,
            quiet: due.lapse === 'mentor',
          }),
        );
      }
      if (due.lapse === 'reset') delete draft.lapseWarnings;
      if (due.lapse === 'student') {
        draft.lapseWarnings = { studentAt: sentAt };
        emit(StudentEvents.lapseWarning.make({ ...ids, days: due.days }));
      }
      if (due.lapse === 'mentor') {
        draft.lapseWarnings = { studentAt, mentorAt: sentAt };
        emit(StudentEvents.lapseReported.make({ ...ids, days: due.days }));
      }
      return ok();
    });
  }

  /**
   * Пауза записи на момент `at` при любом статусе: идущая, последняя, счёт
   * и остаток за поток (срок — `facts.idleTermDays`), можно ли взять паузу —
   * тем же правилом и порядком, что отказы `takePause`.
   */
  pauseState(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseState {
    return this.pauses(day).stateAt(
      at,
      facts.idleTermDays,
      this.pauseBlock(at, facts),
    );
  }

  /**
   * Последние дни готовых сроков паузы на `at` (неделя, две недели, остаток)
   * — тем же правилом, что `takePause`; взять паузу нельзя — `undefined`.
   */
  pauseEnds(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseEnds | undefined {
    return this.pauses(day).endsAt(
      at,
      facts.idleTermDays,
      this.pauseBlock(at, facts),
    );
  }

  /**
   * Пауза глазами ментора на `at` для экрана срока — тем же правилом, что
   * `takePause` (`mentorDueAt` без продлеваемой паузы): с какого последнего
   * дня паузы ментору придёт сообщение (не раньше сегодня — дело уже было) и
   * какой день продлеваемой паузы ему сообщён. Паузу взять нельзя —
   * `undefined`.
   */
  pauseMentor(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseMentorDays | undefined {
    if (this.pauseEnds(at, facts, day) === undefined) return undefined;
    const target = this.pauses(day).extendable(at);
    const told = target?.mentorToldUntil;
    return {
      mentorFromLastDay: day.dayOf(Math.max(this.mentorDueAt(at, target), at)),
      ...(told === undefined
        ? {}
        : { mentorToldLastDay: day.lastDayBefore(told) }),
    };
  }

  /**
   * «Взять паузу» студентом. Есть продлеваемая пауза (`StudyPauses.extendable`:
   * идёт или кончилась сегодня сроком или занятием) — продление встык
   * (`pauseExtended`): конец — от прежнего, кончилась занятием — от сегодня
   * или «как было» (прежний конец); было занятие после её конца — простой с
   * повторного взятия (`resumedAt`).
   * Иначе — новая от сегодня (`pauseTaken`); истёкшую незакрытую она
   * закрывает сроком. Конец — начало дня школы через `days` дней. Отказы по
   * порядку: не учится или поток не идёт — `NOT_STUDYING`; зачислен —
   * `STREAM_NOT_STARTED`; ждёт итога — `AWAITS_OUTCOME`; идёт занятие —
   * `SESSION_RUNNING`; конец, который видел человек (`seenUntil`), не совпал с
   * продлеваемой паузой, или «как было» не к паузе, кончившейся занятием
   * сегодня, — `PAUSE_CHANGED`; срок больше остатка за поток — `PAUSE_TOO_LONG`
   * с остатком. Снимает цепочку простоя (дела закроет реакция); были
   * действительные предупреждения о записи — в ответе даты цепочки «если не
   * вернётся к концу паузы» (`lapseAfter`, прогноз `lapseOutlook`).
   */
  takePause(
    request: PauseRequest,
    facts: InactivityFacts,
    day: SchoolDay,
    at: Timestamp,
  ): Result<PauseTaken, PauseRefusal> {
    const blocked = this.pauseBlock(at, facts);
    if (blocked !== undefined) return PAUSE_BLOCKS[blocked].err();
    const pauses = this.pauses(day);
    const target = pauses.extendable(at);
    const asBefore =
      'asBefore' in request ? pauses.asBeforeDays(target, at) : undefined;
    const days = 'days' in request ? request.days : asBefore;
    if (request.seenUntil !== target?.until || days === undefined) {
      return PAUSE_CHANGED.err(
        target === undefined ? {} : { lastDay: pauses.lastDay(target) },
      );
    }
    const leftDays = pauses.leftDays(facts.idleTermDays);
    if (days > leftDays) return PAUSE_TOO_LONG.err({ leftDays });
    const until =
      asBefore === undefined || target === undefined
        ? pauses.untilFor(at, days)
        : target.until;
    const lastDay = day.lastDayBefore(until);
    const warned = this.validLapseWarnings(at, facts) !== undefined;
    const resumed =
      target !== undefined &&
      target !== pauses.current(at) &&
      target !== this.pauseInIdle(at);
    const mentor = this.mentorTold(target, until, at);
    const toldUntil = target?.mentorToldUntil;
    const previous = this.pauseInIdleBefore(at, target);
    // Что было у ментора до паузы — взятие снимает цепочку, после не прочесть
    const idleNoticedAt = this.idleCase(facts)
      ? this.noticedAt('inactivity_warn_mentor')
      : undefined;
    const recordWasAt =
      this.validLapseWarnings(at, facts)?.mentorAt === undefined
        ? undefined
        : this.lapseOutlook(at, facts)?.recordAt;
    const taken = this.change(at, (draft, emit) => {
      this.clearIdle(draft);
      const list = draft.pauses ?? [];
      const last = list.at(-1);
      let pause: StudyPause;
      let result: PauseTaken['result'];
      if (target !== undefined && last !== undefined) {
        // Кончилась сегодня сроком или занятием — та же пауза снова идёт;
        // после неё было занятие (её нет в нынешнем простое) — простой уже
        // начался, пауза для него идёт с `at`
        if (resumed) last.resumedAt = at;
        delete last.ended;
        last.until = until;
        last.extensions += 1;
        emit(
          StudentEvents.pauseExtended.make({
            ...this.ref(),
            until,
            lastDay,
            wasLastDay: pauses.lastDay(target),
            number: pauses.numberOf(target),
            extensions: last.extensions,
          }),
        );
        pause = last;
        result = 'extended';
      } else {
        const expired = StudyPauses.expiredOf(list, at);
        if (expired !== undefined) {
          expired.ended = { at: expired.until, by: 'term' };
        }
        pause = { takenAt: at, until, extensions: 0 };
        draft.pauses = [...list, pause];
        emit(
          StudentEvents.pauseTaken.make({
            ...this.ref(),
            until,
            lastDay,
            number: draft.pauses.length,
          }),
        );
        result = 'taken';
      }
      if (mentor !== 'none') {
        pause.mentorToldUntil = until;
        emit(
          StudentEvents.pauseReported.make({
            ...this.ref(),
            lastDay,
            told: mentor,
            ...(toldUntil === undefined
              ? {}
              : { toldLastDay: day.lastDayBefore(toldUntil) }),
            number: (draft.pauses ?? []).indexOf(pause) + 1,
            extensions: pause.extensions,
            ...(previous === undefined
              ? {}
              : { previousLastDay: pauses.lastDay(previous) }),
            ...(idleNoticedAt === undefined ? {} : { idleNoticedAt }),
            ...(recordWasAt === undefined ? {} : { recordWasAt }),
          }),
        );
      }
      return ok({ result, until, lastDay, mentor });
    });
    const after = warned ? this.lapseOutlook(at, facts) : undefined;
    if (!taken.ok || after === undefined) return taken;
    return ok({
      ...taken.value,
      lapseAfter: { warnAt: after.warnAt, recordAt: after.recordAt },
    });
  }

  /**
   * «Напомнить позже» ментора: решение `{at, until?}` глушит дело «не
   * занимается» до `until` — начало дня школы через `days` дней
   * (`keepUntil`; нет дней — до нового простоя), событие `mentorKept`;
   * отметки и дата записи «перестал учиться» не трогаются. Отказы —
   * `keepRefusal`.
   */
  keep(
    days: number | undefined,
    facts: InactivityFacts,
    day: SchoolDay,
    at: Timestamp,
  ): Result<{ readonly until?: Timestamp }, KeepError> {
    const refused = this.keepRefusal(at, facts, day);
    if (refused !== undefined) return refused;
    const term =
      days === undefined ? {} : { until: this.keepUntil(at, days, day) };
    return this.change(at, (draft, emit) => {
      draft.mentorKeep = { at, ...term };
      emit(StudentEvents.mentorKept.make({ ...this.ref(), ...term }));
      return ok(term);
    });
  }

  /**
   * Сроки готовых кнопок «Напомнить позже» на `at` — тем же правилом, что
   * `keep` (`keepUntil`, `KEEP_PRESET_DAYS`); «Напомнить позже» невозможно
   * (`keepRefusal`) — `undefined` (К3).
   */
  keepEnds(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): KeepEnds | undefined {
    if (this.keepRefusal(at, facts, day) !== undefined) return undefined;
    return {
      week: this.keepUntil(at, KEEP_PRESET_DAYS.week, day),
      twoWeeks: this.keepUntil(at, KEEP_PRESET_DAYS.twoWeeks, day),
    };
  }

  // ── Служебное ──

  private ref(): { studentId: string; userId: string; streamId: string } {
    return {
      studentId: this.state.uuid,
      userId: this.state.userId,
      streamId: this.state.streamId,
    };
  }

  /**
   * `change` для записей, которыми трогают выпускника: у завершённой записи
   * без `completedAt` (до появления поля) момент выпуска фиксируется прежним
   * `updatedAt` — иначе запись сдвинула бы `graduatedAt` и срок пересмотра.
   */
  private changeRecord<R extends Result<unknown, unknown>>(
    at: Timestamp,
    apply: (draft: StudentState, emit: (event: StudentEvent) => void) => R,
  ): R {
    const graduatedAt = this.graduatedAt();
    return this.change(at, (draft, emit) => {
      if (draft.completedAt === undefined && graduatedAt !== undefined) {
        draft.completedAt = graduatedAt;
      }
      return apply(draft, emit);
    });
  }

  /**
   * Срок «Напомнить позже» в `days` дней от `at`: начало дня школы — обход в
   * 19:00 UTC — полночь школы, дело откроется в начале названного дня. Одно
   * место правила для команды (`keep`) и чтения (`keepEnds`).
   */
  private keepUntil(at: Timestamp, days: number, day: SchoolDay): Timestamp {
    return day.startOfDayAfter(at, days);
  }

  /**
   * Почему «Напомнить позже» нельзя в `at`, по порядку: не учится или поток
   * не идёт — `NOT_STUDYING`; ждёт итога — `AWAITS_OUTCOME`; пауза идёт —
   * `ON_PAUSE` с её последним днём школы; ментору не сообщено —
   * `IDLE_RESUMED`; дело не ждёт, решение действует — `ALREADY_KEPT`. Можно
   * — `undefined`.
   */
  private keepRefusal(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): Result<never, KeepError> | undefined {
    if (this.state.status !== 'active' || !facts.streamRunning) {
      return NOT_STUDYING.err();
    }
    if (facts.awaitsOutcome) return AWAITS_OUTCOME.err();
    const pause = this.pauseAt(at);
    if (pause !== undefined) {
      return ON_PAUSE.err({ lastDay: day.lastDayBefore(pause.until) });
    }
    if (this.noticedAt('inactivity_warn_mentor') === undefined) {
      return IDLE_RESUMED.err();
    }
    if (!this.idleCase(facts)) return ALREADY_KEPT.err();
    return undefined;
  }

  /** Журнал занятий текущего состояния. */
  private sessions(): StudySessionLog {
    return StudySessionLog.of(this.state);
  }

  /**
   * Почему паузу взять нельзя в `at` — без остатка (его считает вызывающий по
   * сроку потока); можно — `undefined`. Учащийся в неидущем потоке — как
   * «не учится», как у `keep`.
   */
  private pauseBlock(
    at: Timestamp,
    facts: InactivityFacts,
  ): Exclude<PauseNoneReason, 'no_left'> | undefined {
    if (!this.isInProgress()) return 'not_studying';
    if (this.isEnrolled()) return 'not_started';
    if (!facts.streamRunning) return 'not_studying';
    if (facts.awaitsOutcome) return 'awaits_outcome';
    if (this.sessions().live(at) !== undefined) return 'session';
    return undefined;
  }

  /** Паузы текущего состояния в днях школы. */
  private pauses(day: SchoolDay): StudyPauses {
    return new StudyPauses(this.state.pauses ?? [], day);
  }

  /**
   * Вид записи; `at` отсекает истёкшее окно возврата (правило — в журнале
   * занятий), без `at` — окно как есть.
   */
  private stateView(at?: Timestamp): StudentView {
    const {
      notices,
      mentorKeep,
      lapseWarnings,
      alumniReview,
      studySessions,
      pauses,
      ...rest
    } = structuredClone(this.state);
    return {
      ...rest,
      session: this.sessions().view(this.isInProgress(), at),
      outcome: {
        category: this.outcomeCategory(),
        signs: this.outcomeSigns(),
      },
      inProgress: this.isInProgress(),
      enrolled: this.isEnrolled(),
      neverStarted: this.neverStarted(),
      passed: this.isPassed(),
    };
  }

  /**
   * Исход записи закрывает открытое занятие черновика (`record_closed`,
   * истёкшее — по таймеру) без события.
   */
  private closeOnRecordEnd(draft: StudentState, at: Timestamp): void {
    const log = this.sessions();
    const open = log.open();
    if (open === undefined) return;
    draft.studySessions = log.replacingLast(
      log.closed(open, 'record_closed', at),
    );
  }

  /** Событие `sessionClosed` с итогом занятия. */
  private sessionClosed(
    closedBy: 'self' | 'program_end',
    summary: SessionSummary,
  ) {
    return StudentEvents.sessionClosed.make({
      ...this.ref(),
      closedBy,
      ...summary,
    });
  }

  /** Записи шагов без зачтённых синхронизацией: работа самого студента. */
  private ownSteps(): StudentState['steps'] {
    return this.state.steps.filter(
      (step) => step.completionSource === undefined,
    );
  }

  /** Когда обход сообщил о простое — студенту или ментору; не сообщал — `undefined`. */
  private noticedAt(kind: StudentNoticeKind): Timestamp | undefined {
    return this.state.notices?.find((n) => n.kind === kind)?.sentAt;
  }

  /**
   * Учёба идёт: запись учится, поток идёт и итога она не ждёт. Дела простоя
   * (`stalledCase`, `idleCase`) смотрят только сюда: на паузе отметок нет —
   * взятие паузы их сняло, а обход на паузе их не ставит (`idleGoes`).
   */
  private studyGoes({
    awaitsOutcome,
    streamRunning,
  }: InactivityFacts): boolean {
    return this.state.status === 'active' && streamRunning && !awaitsOutcome;
  }

  /** Простой идёт в `at`: учёба идёт (`studyGoes`) и запись не на паузе. */
  private idleGoes(at: Timestamp, facts: InactivityFacts): boolean {
    return this.studyGoes(facts) && this.pauseAt(at) === undefined;
  }

  /**
   * Цепочка простоя непуста: есть отметка обхода, решение «Напомнить позже» или
   * предупреждение о записи «перестал учиться».
   */
  private hasIdleChain(): boolean {
    return (
      (this.state.notices?.length ?? 0) > 0 ||
      this.state.mentorKeep !== undefined ||
      this.state.lapseWarnings !== undefined
    );
  }

  /** Часть ответа действия, которое кончит идущую паузу: её конец по сроку. */
  private pauseEndedBy(at: Timestamp): { pauseEnded?: PauseEnded } {
    const current = this.pauseAt(at);
    return current === undefined
      ? {}
      : { pauseEnded: { until: current.until } };
  }

  /**
   * Идущая в `at` пауза записи (`StudyPauses.currentOf`); читают и правила
   * записи, и состав потока (положение «на паузе»).
   */
  pauseAt(at: Timestamp): StudyPause | undefined {
    return StudyPauses.currentOf(this.state.pauses ?? [], at);
  }

  /**
   * Конец идущей паузы черновика: `ended` с моментом и причиной. Паузы нет
   * или она уже кончилась — запись не трогается (ключа `pauses` не прибавится).
   */
  private endPause(
    draft: StudentState,
    at: Timestamp,
    by: StudyPauseEnding,
  ): void {
    const current = StudyPauses.currentOf(draft.pauses ?? [], at);
    if (current !== undefined) current.ended = { at, by };
  }

  /**
   * Действие студента (шаг, начало, продолжение, возврат занятия) сбрасывает
   * цепочку простоя и кончает идущую паузу (`study`); непустая цепочка или
   * пауза — событие `studyResumed` (дела простоя уходят).
   */
  private resumeStudy(
    draft: StudentState,
    emit: (event: StudentEvent) => void,
    at: Timestamp,
  ): void {
    const resumed = this.hasIdleChain() || this.pauseAt(at) !== undefined;
    this.clearIdle(draft);
    this.endPause(draft, at, 'study');
    if (resumed) emit(StudentEvents.studyResumed.make(this.ref()));
  }

  /** Тихий сброс цепочки простоя: отметки, решение «Напомнить позже» и предупреждения о записи. */
  private clearIdle(draft: StudentState): void {
    draft.notices = [];
    delete draft.mentorKeep;
    delete draft.lapseWarnings;
  }

  /**
   * Предупреждения о записи, пока действительны: простой не меньше срока
   * потока. Срок увеличили и простой стал меньше — недействительны (обход их
   * снимет).
   */
  private validLapseWarnings(
    at: Timestamp,
    facts: InactivityFacts,
  ): StudentState['lapseWarnings'] {
    const warnings = this.state.lapseWarnings;
    return this.inactiveDays(at) >= facts.idleTermDays ? warnings : undefined;
  }

  /** Полных суток от `from` до `at`. */
  private fullDays(from: Timestamp, at: Timestamp): number {
    return Math.floor((at - from) / DAY_MS);
  }

  /** Первый момент обхода (`INACTIVITY_SWEEP_AT` по UTC) не раньше `t`. */
  private nextSweep(t: Timestamp): Timestamp {
    const day = new Date(t);
    const sweep = Date.UTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      INACTIVITY_SWEEP_AT.hour,
      INACTIVITY_SWEEP_AT.minute,
    );
    return sweep >= t ? sweep : sweep + DAY_MS;
  }

  /**
   * Время без занятий на момент `at`, мс: от `idleSince()` минус время пауз
   * этого простоя (`StudyPauses.pausedMs`). Нет `idleSince()` — `undefined`:
   * запасное значение у каждого потребителя своё (обход — от зачисления,
   * состав — 0). Читают обход простоя, `getStudentIdle` и состав потока —
   * одно вычисление на всех.
   */
  idleMs(at: Timestamp): number | undefined {
    const since = this.idleSince();
    if (since === undefined) return undefined;
    return (
      at - since - StudyPauses.pausedMs(this.state.pauses ?? [], since, at)
    );
  }

  /**
   * Полных дней без занятий на момент `at`: по `idleMs`, нет `idleSince()` —
   * от зачисления, как до пауз.
   */
  inactiveDays(at: Timestamp): number {
    const ms = this.idleMs(at) ?? at - this.state.enrolledAt;
    return Math.floor(ms / DAY_MS);
  }

  /**
   * Кому обходу пора сообщить о простое в `at`. Простой идёт (`idleGoes`) и
   * дней без пауз не меньше порога: студенту — с 3-го дня, если в этот
   * простой не сообщено; ментору — с 7-го (была пауза в простое — через 2
   * полных дня после её конца), если не сообщено или срок «Напомнить позже» вышел
   * (`until ≤ at`), а отметка не новее решения. Истёкшую незакрытую паузу
   * обход закрывает (`close`); если простой идёт и она в нём — её конец
   * ставит отметку студенту вместо `inactivityWarning` (`pauseEnd`). Ждущему
   * итога, зачисленному и в неидущем потоке — никому; выданные отметки
   * остаются. Шаг цепочки срока — `lapseStep`.
   */
  private dueNotices(at: Timestamp, facts: InactivityFacts): DueNotices {
    const days = this.inactiveDays(at);
    const idle = this.idleGoes(at, facts);
    const goes = idle && days >= WARN_AFTER_DAYS;
    const pauses = this.state.pauses ?? [];
    const close = StudyPauses.expiredOf(pauses, at);
    const inIdle = this.pauseInIdle(at);
    const pauseEnd = idle && close !== undefined && close === inIdle;
    const mentorDue =
      inIdle === undefined
        ? goes && days >= REPORT_AFTER_DAYS
        : idle &&
          this.fullDays(StudyPauses.endOf(inIdle), at) >=
            REPORT_AFTER_PAUSE_DAYS;
    const mentorAt = this.noticedAt('inactivity_warn_mentor');
    const keep = this.state.mentorKeep;
    const keepExpired =
      keep?.until !== undefined &&
      keep.until <= at &&
      mentorAt !== undefined &&
      mentorAt <= keep.at;
    const lapse = this.lapseStep(at, days, facts);
    const student =
      goes &&
      !pauseEnd &&
      this.noticedAt('inactivity_warn_student') === undefined;
    const mentor = mentorDue && (mentorAt === undefined || keepExpired);
    return {
      days,
      student,
      mentor,
      ...(lapse === undefined ? {} : { lapse }),
      ...(close === undefined ? {} : { close }),
      pauseEnd,
      pending: student || mentor || lapse !== undefined || close !== undefined,
    };
  }

  /**
   * Пауза нынешнего простоя в `at` (`StudyPauses.inIdleOf`): кончилась
   * сроком после начала простоя, занятий после неё не было. Читают и правила
   * простоя, и состав с карточкой («не считая паузы»).
   */
  pauseInIdle(at: Timestamp): StudyPause | undefined {
    const since = this.idleSince();
    return since === undefined
      ? undefined
      : StudyPauses.inIdleOf(this.state.pauses ?? [], since, at);
  }

  /**
   * Что сообщить ментору о паузе `target` (продлеваемой; нет — новой) с
   * концом `until` (правило 11): ментору сообщён конец — любой его сдвиг
   * (и раньше, и ниже порога: у ментора неверная дата), тот же — ничего; не
   * сообщён — впервые, если пауза заходит за день дела ментору без неё
   * (`mentorDueAt`).
   */
  private mentorTold(
    target: StudyPause | undefined,
    until: Timestamp,
    at: Timestamp,
  ): PauseMentorTold {
    const told = target?.mentorToldUntil;
    if (told !== undefined) return told === until ? 'none' : 'moved';
    return until > this.mentorDueAt(at, target) ? 'first' : 'none';
  }

  /**
   * День дела ментору без паузы `without` (правило 11) — тот же порог, что
   * у обхода (`dueNotices`): ментору сообщено — момент отметки (прошёл);
   * была другая пауза в нынешнем простое — обход через 2 полных дня после её
   * конца; иначе — обход, когда от начала простоя станет 7 полных суток (нет
   * начала — от зачисления, как у обхода).
   */
  private mentorDueAt(at: Timestamp, without?: StudyPause): Timestamp {
    const noticed = this.noticedAt('inactivity_warn_mentor');
    if (noticed !== undefined) return noticed;
    const prior = this.pauseInIdleBefore(at, without);
    if (prior !== undefined) {
      return this.nextSweep(
        StudyPauses.endOf(prior) + REPORT_AFTER_PAUSE_DAYS * DAY_MS,
      );
    }
    const since = this.idleSince() ?? this.state.enrolledAt;
    return this.nextSweep(since + REPORT_AFTER_DAYS * DAY_MS);
  }

  /**
   * Пауза нынешнего простоя в `at`, кроме `without`: для продлеваемой паузы
   * — прошлая перед ней (`StudyPauses.inIdleOf` списка без неё).
   */
  private pauseInIdleBefore(
    at: Timestamp,
    without: StudyPause | undefined,
  ): StudyPause | undefined {
    const since = this.idleSince();
    if (since === undefined) return undefined;
    const list = (this.state.pauses ?? []).filter((p) => p !== without);
    return StudyPauses.inIdleOf(list, since, at);
  }

  /**
   * Шаг цепочки срока без занятий в `at`. Предупреждения есть, а простой
   * меньше срока (срок увеличили) — тихий сброс. Иначе нужен идущий простой с
   * моментом начала (`idleSince`; нет — цепочки нет): дней не меньше срока и
   * предупреждения нет — студенту; студенту было не меньше 2 полных дней
   * назад, ментору нет — ментору. Шаги — от фактических предупреждений.
   */
  private lapseStep(
    at: Timestamp,
    days: number,
    facts: InactivityFacts,
  ): LapseStep | undefined {
    const warnings = this.state.lapseWarnings;
    if (warnings !== undefined && days < facts.idleTermDays) return 'reset';
    if (!this.idleGoes(at, facts) || this.idleSince() === undefined) {
      return undefined;
    }
    if (warnings === undefined) {
      return days >= facts.idleTermDays ? 'student' : undefined;
    }
    const mentorDue =
      warnings.mentorAt === undefined &&
      this.fullDays(warnings.studentAt, at) >= LAPSE_STEP_DAYS;
    return mentorDue ? 'mentor' : undefined;
  }
}
