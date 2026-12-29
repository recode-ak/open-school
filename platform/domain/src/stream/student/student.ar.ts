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
import { DAY_MS } from '../student-group.const';
import { MentorKeepRule } from './mentor-keep-rule';
import type { KeepError } from './mentor-keep-rule.types';
import { StudentErrors } from './student.errors';
import { StudentEvents } from './student.events';
import {
  type Begun,
  MEMBER_STATUSES,
  MODULE_OUTCOMES,
  type ModuleOutcome,
  type ReturnDecline,
  type StudentNoticeKind,
  StudentState,
  type StudentStay,
  type StudyLinks,
  type StudyPause,
  type StudyPauseEnding,
} from './student.state';
import {
  type IdleState,
  type InactivityFacts,
  type KeepEnds,
  type LapseOutlook,
  MINUTE_MS,
  type ModuleSign,
  type OutcomeCategory,
  OutcomeCategoryVo,
  type OutcomeSign,
  OutcomeSignVo,
  SESSION_IDLE_MINUTES,
  SESSION_RETURN_WINDOW_MINUTES,
  type SessionStats,
  type SessionSummary,
  type StudentEntry,
  type StudentOutcome,
  type WaitWhat,
} from './student.types';
import { StudentIdleChain } from './student-idle-chain';
import { StudentStays } from './student-stays';
import type { StudyEnding } from './study-ending.types';
import { StudyPauseRule } from './study-pause-rule';
import { StudyPauses } from './study-pauses';
import type {
  PauseEnds,
  PauseMentorDays,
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
  AWAITS_OUTCOME,
  LAPSE_NOT_DUE,
  NOT_ABANDONED,
  NOT_ENROLLED,
  NOT_STUDYING,
  NOT_COMPLETABLE,
  NOT_COMPLETED,
  NEXT_NOT_ALLOWED,
  NOTHING_TO_RETURN,
  PAUSE_CHANGED,
  PAUSE_TOO_LONG,
  POLIS_PENDING,
  REQUEST_NOT_PENDING,
  RETURN_EXPIRED,
  RETURN_NOT_PENDING,
  RETURN_PENDING,
  SESSION_NOT_OPEN,
  SESSION_REQUIRED,
  SESSION_RUNNING,
  SESSION_SUPERSEDED,
  STEP_ALREADY_ISSUED,
  STEP_NOT_CURRENT,
  STEP_NOT_ISSUED,
  STUDY_CLOSED,
  STREAM_NOT_STARTED,
  STUDYING_THIS_STREAM,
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
    reenroll: {
      from: ['abandoned'],
      to: 'enrolled',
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
/** Переходы, которые хранит polis и начинает человек (исход — отдельно). */
type BegunTransition = 'approve' | 'reinstate' | 'reenroll' | 'drop';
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
 * прогресса и простоя), периодов участия, того, кто поставил исход, и момента
 * первого исхода, без ссылок на цели и урок в polis, плюс ответы вопросов
 * агрегата. Просьбы вернуться в виде нет:
 * причину отказа видят только сам человек и ментор — их чтения спрашивают
 * агрегат (`pendingReturnAt`, `lastReturnDecline`).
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
      'returnRequest',
      'stays',
      'outcomeBy',
      'firstOutcomeAt',
      'begun',
      'goals',
      'lesson',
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

/**
 * Агрегат Student — запись пользователя на потоке: выдача и завершение шагов,
 * занятия, исход и простой (отметки обхода, «Напомнить позже»). Вопросы о занятиях —
 * `StudySessionLog`, о простое и цепочке срока — `StudentIdleChain`, срок и
 * отказы «Напомнить позже» — `MentorKeepRule`, отказы и состояние паузы —
 * `StudyPauseRule`; меняет запись только агрегат.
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
      ...(enrolled ? { stays: [{ from: at, came: 'self' as const }] } : {}),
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

  /**
   * Запись в набор, которую ждёт polis: «начато» с id периода, события нет —
   * оно уйдёт с `confirmEnroll`. До тех пор запись видит только разбор
   * (`isUnconfirmed`).
   */
  static createBegun(
    input: Omit<CreateStudent, 'entry'>,
    periodId: string,
    at: Timestamp,
  ): Result<StudentAr, never> {
    const { uuid, streamId, userId, firstStepId } = input;
    const state: StudentState = {
      ...StudentAr.newState(uuid, at),
      streamId,
      userId,
      enrolledAt: at,
      status: 'enrolled',
      currentStepId: firstStepId,
      steps: [],
      stays: [{ from: at, came: 'self', periodId }],
      begun: { action: 'enroll', at, by: userId, calledAt: at, periodId },
    };
    return ok(new StudentAr(state));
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

  /** Периоды участия в потоке от старых к новым (`StudentStays`). */
  stays(): readonly StudentStay[] {
    return this.periods().all();
  }

  /**
   * Нынешний исход и кто его поставил; `undefined` — исхода нет. Без `by` —
   * поставлен до того, как автора хранят.
   */
  outcome(): StudentOutcome | undefined {
    const outcome = MODULE_OUTCOMES.find((it) => it === this.state.status);
    if (outcome === undefined) return undefined;
    const { outcomeBy: by } = this.state;
    return { outcome, ...(by !== undefined && { by }) };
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
   * заявка отклонена. Ждущие заявка и просьба ушедшего вернуться не
   * терминальны — по ним нужно решение.
   */
  isTerminal(): boolean {
    return (
      !this.isInProgress() && !this.isRequested() && !this.hasPendingReturn()
    );
  }

  /**
   * Просьба ушедшего вернуться ждёт решения ментора: просьба есть, а отказа
   * нет или он раньше неё (отказ по прошлой просьбе).
   */
  hasPendingReturn(): boolean {
    return this.pendingReturnAt() !== undefined;
  }

  /** Дата подачи ждущей просьбы вернуться; не ждёт — `undefined`. */
  pendingReturnAt(): Timestamp | undefined {
    const request = this.state.returnRequest;
    if (request === undefined) return undefined;
    const { at, declined } = request;
    return declined === undefined || declined.at < at ? at : undefined;
  }

  /**
   * С какого момента запись ждёт решения ментора по `what`: заявка в поток
   * — подача (`enrolledAt`), пока заявка ждёт; просьба вернуться — подача
   * ждущей просьбы; итог — конец программы (`programDoneAt`), а вернувшийся
   * после неё — с возврата, если запись ждёт итога (`awaitsOutcome` — по
   * снимку потока, `StudentProgressDqs`).
   * Не ждёт — `undefined`.
   */
  waitingSince(what: WaitWhat, awaitsOutcome: boolean): Timestamp | undefined {
    switch (what) {
      case 'enrollment':
        return this.isRequested() ? this.state.enrolledAt : undefined;
      case 'return':
        return this.pendingReturnAt();
      case 'outcome': {
        if (!awaitsOutcome) return undefined;
        const { activeSince, enrolledAt } = this.state;
        return Math.max(this.programDoneAt() ?? 0, activeSince ?? enrolledAt);
      }
    }
  }

  /**
   * Когда обход предупредил человека, что запись «перестал учиться» близко;
   * не предупреждал — `undefined`.
   */
  lapseWarnedAt(whom: 'student' | 'mentor'): Timestamp | undefined {
    const { studentAt, mentorAt } = this.state.lapseWarnings ?? {};
    return whom === 'student' ? studentAt : mentorAt;
  }

  /**
   * Последний отказ ментора по просьбе вернуться — хранится и при новой
   * ждущей просьбе (его видит ментор); просьб или отказа не было — `undefined`.
   */
  lastReturnDecline(): ReturnDecline | undefined {
    return this.state.returnRequest?.declined;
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
   * Когда организатор убрал запись при пересмотре выпускников; не убрана —
   * `undefined`.
   */
  alumniRemovedAt(): Timestamp | undefined {
    const review = this.state.alumniReview;
    return review?.decision === 'removed' ? review.at : undefined;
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
   * Когда запись впервые получила исход: смена исхода этот момент не
   * двигает, в отличие от `graduatedAt`. Незавершённая запись — `undefined`.
   */
  firstGraduatedAt(): Timestamp | undefined {
    const graduated = this.graduatedAt();
    return graduated === undefined
      ? undefined
      : (this.state.firstOutcomeAt ?? graduated);
  }

  /**
   * Конец участия: у завершённой — момент выпуска (`graduatedAt`), у
   * ушедшей — день ухода (`leftAt`). Живая запись и не участник — `undefined`.
   */
  endedAt(): Timestamp | undefined {
    switch (this.outcomeCategory()) {
      case 'completed':
        return this.graduatedAt();
      case 'abandoned':
        return this.leftAt();
      default:
        return undefined;
    }
  }

  /**
   * Учёба кончилась позже `since`. Исход могли сменить: учёба кончилась с
   * первым. У завершённой без `completedAt` момент неизвестен: `updatedAt`
   * говорит, когда запись меняли, — она не в счёт.
   */
  hasEndedSince(since: Timestamp): boolean {
    const { firstOutcomeAt, completedAt } = this.state;
    const at = this.isGraduate()
      ? (firstOutcomeAt ?? completedAt)
      : this.endedAt();
    return at !== undefined && at > since;
  }

  /**
   * Чем кончилась учёба — теми же полями, что у `completed` и `abandoned`;
   * исход — нынешний, хотя бы его и сменили. Не кончилась или причина ухода не записана (прежние записи) — нет.
   */
  ending(): StudyEnding | undefined {
    const { uuid: studentId, streamId, userId, abandonDetails } = this.state;
    const ref = { studentId, streamId, userId };
    const outcome = MODULE_OUTCOMES.find((it) => it === this.state.status);
    if (outcome !== undefined) return { kind: 'completed', ...ref, outcome };
    if (this.state.status !== 'abandoned' || !abandonDetails) return undefined;
    return { kind: 'abandoned', ...ref, who: abandonDetails.who };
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
   * пройденной). `since` задачи «Пора поставить итог» у сверки и вклада;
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

  /** Точка отсчёта бездействия (`StudentIdleChain.idleSince`). */
  idleSince(): Timestamp | undefined {
    return this.idle().idleSince();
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

  /** Время в занятиях на отрезке `[from, to)`, мс; занятий не было — 0. */
  studyTimeWithin(from: Timestamp, to: Timestamp): number {
    return this.sessions().timeWithin(from, to);
  }

  /** Время на паузах, идущей и закрытых, на отрезке `[from, to)`, мс. */
  pausedTimeWithin(from: Timestamp, to: Timestamp): number {
    return StudyPauses.pausedMs(this.state.pauses ?? [], from, to);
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

  /** Пора ли обходу тронуть простой (`StudentIdleChain.needsInactivityNotice`). */
  needsInactivityNotice(at: Timestamp, facts: InactivityFacts): boolean {
    return this.idle().needsInactivityNotice(at, facts);
  }

  /** Пора ли записать «перестал учиться» (`StudentIdleChain.lapseDue`). */
  lapseDue(at: Timestamp, facts: InactivityFacts): boolean {
    return this.idle().lapseDue(at, facts);
  }

  /** Прогноз цепочки срока на момент `at` (`StudentIdleChain.lapseOutlook`). */
  lapseOutlook(
    at: Timestamp,
    facts: InactivityFacts,
  ): LapseOutlook | undefined {
    return this.idle().lapseOutlook(at, facts);
  }

  /** Ждёт ли задача «Учёба стоит» студента (`StudentIdleChain.stalledCase`). */
  stalledCase(facts: InactivityFacts): boolean {
    return this.idle().stalledCase(facts);
  }

  /** Ждёт ли задача ментора «не занимается» (`StudentIdleChain.idleCase`). */
  idleCase(facts: InactivityFacts): boolean {
    return this.idle().idleCase(facts);
  }

  /** С какого мига ждут задачи простоя студента и ментора; не ждут — пусто. */
  idleNotices(facts: InactivityFacts): {
    readonly student?: Timestamp | undefined;
    readonly mentor?: Timestamp | undefined;
  } {
    const idle = this.idle();
    return {
      ...(this.stalledCase(facts) && {
        student: idle.noticedAt('inactivity_warn_student'),
      }),
      ...(this.idleCase(facts) && {
        mentor: idle.noticedAt('inactivity_warn_mentor'),
      }),
    };
  }

  /** Простой на момент `at` (`StudentIdleChain.idleState`). */
  idleState(at: Timestamp, facts: InactivityFacts): IdleState {
    return this.idle().idleState(at, facts);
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
   * `alumniReview`, `studySessions`, `pauses` и `returnRequest`, блок
   * `session` и ответы вопросов.
   */
  override view(): StudentView {
    return this.stateView();
  }

  // ── Переходы ──

  /** Действие, отданное polis и ещё не записанное; нет — запись свободна. */
  begun(): Begun | undefined {
    return this.state.begun && { ...this.state.begun };
  }

  /**
   * Записано ли `begun`, начатое раньше: «начато» снимают и доведённому
   * действию, и отвергнутому. Узнаётся по моменту нажатия — им датировано всё,
   * что действие записывает.
   */
  hasDone({ action, at, by, stepId }: Begun): boolean {
    switch (action) {
      case 'enroll':
      case 'reenroll':
      case 'approve':
      case 'reinstate':
        return (
          !this.isUnconfirmed() && this.stays().some((it) => it.from === at)
        );
      case 'drop':
      case 'abandon':
        return this.stays().some(({ gone }) => gone?.at === at);
      case 'advance':
      case 'notAdvance':
      case 'markUnfinished': {
        const { status, completedAt, outcomeBy } = this.state;
        const { to } = StudentArDef.transitions[action];
        return status === to && completedAt === at && outcomeBy === by;
      }
      case 'completeStep':
        // Шаг мог быть пройден раньше: тогда нажатие лишь выдало следующий
        return this.state.steps.some(
          (it) =>
            it.issuedAt === at ||
            (it.stepId === stepId && it.completedAt === at),
        );
    }
  }

  /** Новая запись, которую polis ещё не подтвердил: школа её не показывает. */
  isUnconfirmed(): boolean {
    return this.state.begun?.action === 'enroll';
  }

  /** Новая запись, которую polis отверг: репозиторий её убирает. */
  isVoid(): boolean {
    return this.state.begun?.refused === true;
  }

  /**
   * Начать переход `op`: дальше его шаги выполняет polis, а запись остаётся
   * прежней. Отказ самого перехода — уже здесь, до polis. Завершает его метод
   * перехода с тем же моментом `at`.
   */
  begin<K extends BegunTransition>(
    op: K,
    who: { readonly by: string; readonly periodId?: string },
    at: Timestamp,
  ): Result<
    void,
    ErrorOf<typeof POLIS_PENDING> | RejectOf<typeof StudentArDef, K>
  > {
    return this.beginAs(op, who, at);
  }

  /** Начать «перестал учиться»: срок проверяется здесь (`lapseDue`). */
  beginLapse(
    at: Timestamp,
    facts: InactivityFacts,
  ): Result<
    void,
    | ErrorOf<typeof POLIS_PENDING>
    | ErrorOf<typeof LAPSE_NOT_DUE>
    | RejectOf<typeof StudentArDef, 'abandon'>
  > {
    if (this.state.begun !== undefined) return POLIS_PENDING.err();
    if (!this.lapseDue(at, facts)) return LAPSE_NOT_DUE.err();
    return this.beginAs('abandon', {}, at);
  }

  /** Начать исход; тот же исход уже стоит — начинать нечего. */
  beginOutcome(
    outcome: ModuleOutcome,
    by: string,
    at: Timestamp,
  ): Result<
    void,
    | ErrorOf<typeof POLIS_PENDING>
    | RejectOf<typeof StudentArDef, OutcomeTransition>
  > {
    if (this.state.begun !== undefined) return POLIS_PENDING.err();
    const { status, outcomeBy } = this.state;
    if (outcome === status) return ok();
    const was = { status, ...(outcomeBy && { by: outcomeBy }) };
    return this.beginAs(OUTCOME_TRANSITIONS[outcome], { by, was }, at);
  }

  /**
   * Начать завершение шага, которым кончается урок. Возможно ли оно, операция
   * проверила прогоном на копии; завершает `completeStep` с тем же `at`.
   */
  beginStep(
    stepId: string,
    at: Timestamp,
  ): Result<void, ErrorOf<typeof POLIS_PENDING>> {
    if (this.state.begun !== undefined) return POLIS_PENDING.err();
    this.changeBegun(at, (draft) => {
      draft.begun = {
        action: 'completeStep',
        stepId,
        by: draft.userId,
        at,
        calledAt: at,
      };
    });
    return ok();
  }

  /** Копия записи: посмотреть, что станет после перемены, не меняя её. */
  copy(): StudentAr {
    return StudentAr.restore(structuredClone(this.state));
  }

  /** Цели и открытый урок записи в polis. */
  study(): StudyLinks {
    const { goals = [], lesson } = structuredClone(this.state);
    return { goals, ...(lesson && { lesson }) };
  }

  /** Записать, что заведено и закрыто в polis; день выпуска не сдвигает. */
  linkStudy({ goals, lesson }: StudyLinks, at: Timestamp): void {
    this.changeRecord(at, (draft) => {
      draft.goals = structuredClone([...goals]);
      if (lesson === undefined) delete draft.lesson;
      else draft.lesson = { ...lesson };
      return ok();
    });
  }

  /** polis зовут снова: разбор ждёт от этого времени. */
  noteCall(at: Timestamp): void {
    this.changeBegun(at, (draft) => {
      if (draft.begun !== undefined) draft.begun.calledAt = at;
    });
  }

  /**
   * polis отказал: «начато» снято, запись прежняя. Новой записи без polis нет —
   * она становится пустой (`isVoid`). `told` — нажавший отказа не видел: уходит
   * событие `actionCancelled`; действие самого приложения никто не ждёт.
   */
  cancelBegun(at: Timestamp, told?: { streamTitle: string; reason: string }) {
    const { action, by } = this.state.begun ?? {};
    const { uuid: studentId, streamId } = this.state;
    this.changeBegun(at, (draft, emit) => {
      if (draft.begun?.action === 'enroll') draft.begun.refused = true;
      else delete draft.begun;
      if (!told || !action || by === undefined) return;
      const payload = { studentId, streamId, by, action, ...told };
      emit(StudentEvents.actionCancelled.make(payload));
    });
  }

  /** polis подтвердил новую запись: она видна, событие `enrolled` уходит. */
  confirmEnroll(moduleId: string): void {
    const { begun } = this.state;
    if (begun?.action !== 'enroll' || begun.refused) {
      // biome-ignore lint/plugin: ERR-01: недостижимо — подтверждают только запись из `createBegun`
      throw new Error(`Запись ${this.uuid}: подтверждать нечего`);
    }
    super.change(begun.at, (draft, emit) => {
      delete draft.begun;
      emit(StudentEvents.enrolled.make({ ...this.ref(), moduleId }));
      return ok();
    });
  }

  /**
   * Активация при запуске потока: зачислен → учится; `activeSince = at` —
   * простой не старше запуска, даже если шаг выдан давно. Цепочка простоя
   * снимается тихо: у зачисленного задач простоя нет.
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
      draft.stays = this.periods().started(at, 'accepted');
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
      draft.stays = this.periods().ended({ at, by: 'self' });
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
   * ухода, просьба вернуться и цепочка простоя снимаются тихо, `activeSince =
   * at` — отсчёт бездействия; событие `reinstated`, ждала просьба — с
   * признаком `onRequest`.
   */
  reinstate(
    resumeStepId: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, 'reinstate'>> {
    const onRequest = this.hasPendingReturn();
    return this.transition('reinstate', at, (draft, emit) => {
      delete draft.abandonDetails;
      this.clearIdle(draft);
      draft.activeSince = at;
      draft.stays = this.periods().started(at, 'accepted');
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
      delete draft.returnRequest;
      emit(
        StudentEvents.reinstated.make(
          onRequest ? { ...this.ref(), onRequest } : this.ref(),
        ),
      );
      return ok();
    });
  }

  /**
   * Повторная запись ушедшего в поток в наборе: ушёл → зачислен той же
   * записью. Шагов у ушедшего в наборе нет (их выдаёт запуск), поэтому
   * запись становится такой же, как новая: `enrolledAt = at` (прежний момент
   * записи остаётся в периодах участия), причина ухода и просьба вернуться
   * сняты; событие `enrolled` — то же, что у `create`, модуль потока — от
   * вызывающего. Идёт ли набор — правила UC.
   */
  reenroll(
    moduleId: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, 'reenroll'>> {
    return this.transition('reenroll', at, (draft, emit) => {
      draft.enrolledAt = at;
      draft.stays = this.periods().started(at, 'self');
      delete draft.abandonDetails;
      delete draft.returnRequest;
      emit(StudentEvents.enrolled.make({ ...this.ref(), moduleId }));
      return ok();
    });
  }

  /**
   * Просьба ушедшего вернуться в поток: записывается в запись (`returnRequest`
   * — когда подана и день ухода), статус «ушёл» не меняется; событие
   * `returnRequested`. День ухода запоминается при первой просьбе и дальше
   * переносится, прошлый отказ хранится до решения новой просьбы. Живая
   * запись — `STUDYING_THIS_STREAM`, не ушедшая — `NOT_ABANDONED`, просьба уже
   * ждёт — `RETURN_PENDING`. Идёт ли поток — правило UC. Просьба ждёт, пока
   * отказ старше неё: часы не позже прошлого отказа (стоят, отстали) — момент
   * просьбы сразу после отказа, иначе событие ушло бы, а просьба не ждала.
   */
  requestReturn(
    at: Timestamp,
  ): Result<
    void,
    | ErrorOf<typeof STUDYING_THIS_STREAM>
    | ErrorOf<typeof NOT_ABANDONED>
    | ErrorOf<typeof RETURN_PENDING>
  > {
    if (this.isInProgress()) return STUDYING_THIS_STREAM.err();
    if (this.outcomeCategory() !== 'abandoned') return NOT_ABANDONED.err();
    if (this.hasPendingReturn()) return RETURN_PENDING.err();
    const leftAt = this.leftAt();
    const declined = this.lastReturnDecline();
    const askedAt = declined === undefined ? at : Math.max(at, declined.at + 1);
    return this.changeRecord(at, (draft, emit) => {
      draft.returnRequest = {
        at: askedAt,
        leftAt,
        ...(declined === undefined ? {} : { declined }),
      };
      emit(StudentEvents.returnRequested.make(this.ref()));
      return ok();
    });
  }

  /**
   * Отказ ментора по ждущей просьбе вернуться: причина и момент — в просьбу,
   * запись остаётся «ушёл»; событие `returnDeclined` несёт причину. Просьба не
   * ждёт (не было, уже решена) — `RETURN_NOT_PENDING`. Часы раньше просьбы
   * (стоят, отстали) — момент отказа — момент просьбы: равный уже решает её,
   * иначе отказ ушёл бы, а просьба ждала.
   */
  declineReturn(
    reason: string,
    at: Timestamp,
  ): Result<void, ErrorOf<typeof RETURN_NOT_PENDING>> {
    const request = this.state.returnRequest;
    if (request === undefined || !this.hasPendingReturn()) {
      return RETURN_NOT_PENDING.err();
    }
    return this.changeRecord(at, (draft, emit) => {
      draft.returnRequest = {
        ...request,
        declined: { at: Math.max(at, request.at), reason },
      };
      emit(StudentEvents.returnDeclined.make({ ...this.ref(), reason }));
      return ok();
    });
  }

  /**
   * Сколько полных суток (вниз) запись ждёт по задаче `what` к моменту `at` —
   * от «ждёт с» (`waitingSince`); не ждёт — `undefined`. Вопрос без
   * изменения состояния: по нему весть ждущему выбирает получателя и дни,
   * запись не пишется (ревью Ф2, V1/V8).
   */
  waitDays(
    what: WaitWhat,
    awaitsOutcome: boolean,
    at: Timestamp,
  ): number | undefined {
    const since = this.waitingSince(what, awaitsOutcome);
    if (since === undefined) return undefined;
    return Math.floor(Math.max(0, at - since) / DAY_MS);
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
    // Начатое уже в polis: срок проверен тогда, настройка могла смениться
    const isBegun = this.state.begun?.action === 'abandon';
    if (!isBegun && !this.lapseDue(at, facts)) return LAPSE_NOT_DUE.err();
    return this.transition('abandon', at, (draft, emit) => {
      draft.abandonDetails = { who: 'platform', cause: 'inactivity' };
      draft.stays = this.periods().ended({
        at,
        by: 'platform',
        idleDays: this.inactiveDays(at),
      });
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
   * сменить), `completedAt` — момент оценки, `outcomeBy` — кто поставил (`by`);
   * при смене момент первой оценки остаётся в `firstOutcomeAt`.
   * Первая постановка — событие `completed`, смена на другой исход —
   * `outcomeChanged` с прежним. `nextPreference`
   * сбрасывается в `undecided`; сброс выбранного «дальше»/«повторить» —
   * событием `nextPreferenceChosen`, чтобы отменилось желание прежнего выбора.
   * Открытое занятие и идущая пауза (`outcome`) закрываются без события.
   */
  complete(
    outcome: ModuleOutcome,
    moduleId: string,
    by: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StudentArDef, OutcomeTransition>> {
    // Повтор того же исхода — не смена: выбор и желание студента не трогаем
    if (outcome === this.state.status) return ok();
    // Прежний исход: у учащегося нет — это первая постановка
    const previous = MODULE_OUTCOMES.find((it) => it === this.state.status);
    const chosen = this.state.completionDetails?.nextPreference ?? 'undecided';
    const gradedAt = this.graduatedAt();
    return this.transition(OUTCOME_TRANSITIONS[outcome], at, (draft, emit) => {
      if (gradedAt !== undefined) draft.firstOutcomeAt ??= gradedAt;
      draft.completionDetails = { nextPreference: 'undecided' };
      draft.completedAt = at;
      draft.outcomeBy = by;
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
    return this.changeStep(at, (draft) => {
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
    return this.changeStep(at, (draft, emit) => {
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
    const ended = this.pauseRule().pauseEndedBy(at);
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
    const ended = this.pauseRule().pauseEndedBy(at);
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
   * Обход простоя: по правилу `StudentIdleChain.dueNotices` закрывает
   * истёкшую паузу сроком (её конец в простое — `pauseEnded` с последним днём
   * школы `day`), ставит отметки «сообщено» (время до минуты) и публикует
   * `inactivityWarning` студенту и `inactivityReported` ментору — по разу на
   * простой; ментору снова, когда вышел срок «Напомнить позже». Цепочка
   * срока — там же: предупреждение студенту (`lapseWarning`), ментору
   * (`lapseReported`) или тихий сброс недействительных предупреждений. Задача
   * конца паузы и задача ментору — тихо (`quiet`), если тот же обход
   * предупредил о записи. Нечего делать — без изменений.
   */
  noticeInactivity(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): Result<void, never> {
    const due = this.idle().dueNotices(at, facts);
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

  /** Пауза записи на момент `at` при любом статусе (`StudyPauseRule.pauseState`). */
  pauseState(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseState {
    return this.pauseRule().pauseState(at, facts, day);
  }

  /** Последние дни готовых сроков паузы на `at` (`StudyPauseRule.pauseEnds`). */
  pauseEnds(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseEnds | undefined {
    return this.pauseRule().pauseEnds(at, facts, day);
  }

  /** Пауза глазами ментора на `at` (`StudyPauseRule.pauseMentor`). */
  pauseMentor(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): PauseMentorDays | undefined {
    return this.pauseRule().pauseMentor(at, facts, day);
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
   * с остатком. Снимает цепочку простоя (задачи закроет реакция); были
   * действительные предупреждения о записи — в ответе даты цепочки «если не
   * вернётся к концу паузы» (`lapseAfter`, прогноз `lapseOutlook`).
   */
  takePause(
    request: PauseRequest,
    facts: InactivityFacts,
    day: SchoolDay,
    at: Timestamp,
  ): Result<PauseTaken, PauseRefusal> {
    const blocked = this.pauseRule().pauseBlock(at, facts);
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
    const warned = this.idle().validLapseWarnings(at, facts) !== undefined;
    const resumed =
      target !== undefined &&
      target !== pauses.current(at) &&
      target !== this.pauseInIdle(at);
    const mentor = this.idle().mentorTold(target, until, at);
    const toldUntil = target?.mentorToldUntil;
    const previous = this.idle().pauseInIdleBefore(at, target);
    // Что было у ментора до паузы — взятие снимает цепочку, после не прочесть
    const idleNoticedAt = this.idleCase(facts)
      ? this.idle().noticedAt('inactivity_warn_mentor')
      : undefined;
    const recordWasAt =
      this.idle().validLapseWarnings(at, facts)?.mentorAt === undefined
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
   * «Напомнить позже» ментора: решение `{at, until?}` глушит задачу «не
   * занимается» до `until` — начало дня школы через `days` дней
   * (`MentorKeepRule.keepUntil`; нет дней — до нового простоя), событие
   * `mentorKept`; отметки и дата записи «перестал учиться» не трогаются.
   * Отказы — `MentorKeepRule.keepRefusal`.
   */
  keep(
    days: number | undefined,
    facts: InactivityFacts,
    day: SchoolDay,
    at: Timestamp,
  ): Result<{ readonly until?: Timestamp }, KeepError> {
    const rule = this.keepRule();
    const refused = rule.keepRefusal(at, facts, day);
    if (refused !== undefined) return refused;
    const term =
      days === undefined ? {} : { until: rule.keepUntil(at, days, day) };
    return this.change(at, (draft, emit) => {
      draft.mentorKeep = { at, ...term };
      emit(StudentEvents.mentorKept.make({ ...this.ref(), ...term }));
      return ok(term);
    });
  }

  /** Сроки готовых кнопок «Напомнить позже» на `at` (`MentorKeepRule.keepEnds`). */
  keepEnds(
    at: Timestamp,
    facts: InactivityFacts,
    day: SchoolDay,
  ): KeepEnds | undefined {
    return this.keepRule().keepEnds(at, facts, day);
  }

  // ── Служебное ──

  /**
   * День ухода ушедшей записи — конец последнего периода участия; у прежних
   * записей его восстанавливает `StudentStays`.
   */
  private leftAt(): Timestamp {
    return this.stays().at(-1)?.gone?.at ?? this.state.updatedAt;
  }

  /** «Начато» не трогает другая перемена: до неё доводят или отменяют начатое. */
  protected override change<R extends Result<unknown, unknown>>(
    at: Timestamp,
    apply: (draft: StudentState, emit: (event: StudentEvent) => void) => R,
  ): R {
    if (this.state.begun !== undefined) this.failBegun('перемена');
    return super.change(at, apply);
  }

  /** Начатое завершение шага доводится своим моментом и снимает «начато». */
  private changeStep<R extends Result<unknown, unknown>>(
    at: Timestamp,
    apply: (draft: StudentState, emit: (event: StudentEvent) => void) => R,
  ): R {
    const { begun } = this.state;
    const isOwn = begun?.action === 'completeStep' && begun.at === at;
    if (!isOwn) return this.change(at, apply);
    return super.change(at, (draft, emit) => {
      delete draft.begun;
      return apply(draft, emit);
    });
  }

  /** Начатый переход завершается своим моментом и снимает «начато». */
  protected override transition<
    K extends keyof typeof StudentArDef.transitions,
    R extends Result<unknown, unknown>,
  >(
    op: K,
    at: Timestamp,
    apply: (draft: StudentState, emit: (event: StudentEvent) => void) => R,
  ) {
    const { begun } = this.state;
    if (begun && (begun.action !== op || begun.at !== at)) this.failBegun(op);
    return super.transition(op, at, (draft, emit) => {
      delete draft.begun;
      return apply(draft, emit);
    });
  }

  private failBegun(what: string): never {
    const { action, at } = this.state.begun ?? {};
    // biome-ignore lint/plugin: ERR-01: недостижимо — операцию останавливает правило `noBegun`, задания берут свободные записи
    throw new Error(
      `Запись ${this.uuid}: ${what}, а уже начато ${action} (${at})`,
    );
  }

  /** Поставить «начато», если переход `op` возможен. */
  private beginAs<
    K extends keyof typeof StudentArDef.transitions & Begun['action'],
  >(
    op: K,
    about: Pick<Begun, 'by' | 'periodId' | 'was'>,
    at: Timestamp,
  ): Result<
    void,
    ErrorOf<typeof POLIS_PENDING> | RejectOf<typeof StudentArDef, K>
  > {
    if (this.state.begun !== undefined) return POLIS_PENDING.err();
    // Возможен ли переход, отвечает он сам — на копии
    const tried = this.copy().transition(op, at, () => ok());
    if (!tried.ok) return tried;
    this.changeBegun(at, (draft) => {
      draft.begun = { action: op, at, calledAt: at, ...about };
    });
    return ok();
  }

  /** Перемена самого «начатого»; день выпуска прежней записи не сдвигает. */
  private changeBegun(
    at: Timestamp,
    apply: (draft: StudentState, emit: (event: StudentEvent) => void) => void,
  ): void {
    const graduatedAt = this.graduatedAt();
    super.change(at, (draft, emit) => {
      if (graduatedAt !== undefined) draft.completedAt ??= graduatedAt;
      apply(draft, emit);
      return ok();
    });
  }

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

  /** Периоды участия текущего состояния. */
  private periods(): StudentStays {
    return new StudentStays(this.state);
  }

  /** Журнал занятий текущего состояния. */
  private sessions(): StudySessionLog {
    return StudySessionLog.of(this.state);
  }

  /** Простой и цепочка срока текущего состояния. */
  private idle(): StudentIdleChain {
    return new StudentIdleChain(
      this.state,
      this.lastActivityAt(),
      this.lastStudyAt(),
    );
  }

  /** «Напомнить позже» текущего состояния. */
  private keepRule(): MentorKeepRule {
    return new MentorKeepRule(this.state, this.idle());
  }

  /** Правило паузы текущего состояния. */
  private pauseRule(): StudyPauseRule {
    return new StudyPauseRule(
      this.state.pauses ?? [],
      { inProgress: this.isInProgress(), enrolled: this.isEnrolled() },
      this.sessions(),
      this.idle(),
    );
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
      returnRequest,
      stays,
      outcomeBy,
      begun,
      goals,
      lesson,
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

  /**
   * Идущая в `at` пауза записи (`StudyPauses.currentOf`); читают
   * `resumeStudy` и чтения потока и студента (положение «на паузе»). Правила
   * записи (`StudentIdleChain`, `MentorKeepRule`, `StudyPauseRule`) берут её
   * у `StudyPauses.currentOf` сами.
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
   * пауза — событие `studyResumed` (задачи простоя уходят).
   */
  private resumeStudy(
    draft: StudentState,
    emit: (event: StudentEvent) => void,
    at: Timestamp,
  ): void {
    const resumed =
      this.idle().hasIdleChain() || this.pauseAt(at) !== undefined;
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

  /** Время без занятий на момент `at`, мс (`StudentIdleChain.idleMs`). */
  idleMs(at: Timestamp): number | undefined {
    return this.idle().idleMs(at);
  }

  /** Полных дней без занятий на момент `at` (`StudentIdleChain.inactiveDays`). */
  inactiveDays(at: Timestamp): number {
    return this.idle().inactiveDays(at);
  }

  /** Пауза нынешнего простоя в `at` (`StudentIdleChain.pauseInIdle`). */
  pauseInIdle(at: Timestamp): StudyPause | undefined {
    return this.idle().pauseInIdle(at);
  }
}
