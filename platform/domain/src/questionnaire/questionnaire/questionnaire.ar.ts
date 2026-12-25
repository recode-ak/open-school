import {
  Aggregate,
  AggregateDef,
  type ErrorOf,
  type EventsOf,
  ok,
  type RejectOf,
  type Result,
  type Timestamp,
} from 'dmg-core';
import * as v from 'valibot';
import {
  LIKERT_SCALE,
  type LikertQuestion,
  type LikertQuestionPool,
  LikertQuestionPoolSchema,
  type LikertScore,
  LikertScoreSchema,
} from './likert/likert-question';
import {
  type ChoiceQuestion,
  type Question,
  type QuestionnairePool,
  QuestionnairePoolSchema,
} from './question';
import { QuestionnaireErrors } from './questionnaire.errors';
import { QuestionnaireEvents } from './questionnaire.events';
import {
  type AnswerVo,
  type QuestionnaireState,
  QuestionnaireState as QuestionnaireStateSchema,
  type QuestionnaireView,
} from './questionnaire.state';
import type {
  AnsweredQuestionVo,
  CourseAnswersView,
  QuestionnaireAnswer,
  QuestionnaireNavigation,
  RespondentView,
} from './questionnaire.types';
import { QuestionnaireEngine } from './questionnaire-engine';

const HOUR_MS = 60 * 60 * 1000;

/** Порог первого напоминания продолжить анкету — сутки простоя. */
export const INVITE_AFTER_HOURS = 24;
/** Порог второго напоминания — неделя простоя; дальше напоминаний нет. */
export const REINVITE_AFTER_DAYS = 7;

export const INVITE_AFTER_IDLE_MS = INVITE_AFTER_HOURS * HOUR_MS;
export const REINVITE_AFTER_IDLE_MS = REINVITE_AFTER_DAYS * 24 * HOUR_MS;
/** Шаг обхода простоя — 5 минут: точность ступеней, не сама ступень. */
export const INTERVAL_MS = 5 * 60 * 1000;

const {
  NOT_ACTIVE,
  NOT_IN_PROGRESS,
  INVALID_ANSWER,
  QUESTION_NOT_CURRENT,
  NO_PREVIOUS_QUESTION,
  CLARIFICATION_NOT_PENDING,
  NO_ANSWER_TO_KEEP,
} = QuestionnaireErrors;

export type GoBackError =
  | ErrorOf<typeof NOT_IN_PROGRESS>
  | ErrorOf<typeof QUESTION_NOT_CURRENT>
  | ErrorOf<typeof NO_PREVIOUS_QUESTION>;

export type SkipClarificationError =
  | ErrorOf<typeof NOT_IN_PROGRESS>
  | ErrorOf<typeof QUESTION_NOT_CURRENT>
  | ErrorOf<typeof CLARIFICATION_NOT_PENDING>;

export type KeepAnswerError =
  | ErrorOf<typeof NOT_IN_PROGRESS>
  | ErrorOf<typeof QUESTION_NOT_CURRENT>
  | ErrorOf<typeof NO_ANSWER_TO_KEEP>;

export type AnswerError =
  | ErrorOf<typeof NOT_IN_PROGRESS>
  | ErrorOf<typeof QUESTION_NOT_CURRENT>
  | ErrorOf<typeof INVALID_ANSWER>;

export type CreateStandardQuestionnaire = {
  readonly uuid: string;
  readonly respondentId: string;
  readonly pool: QuestionnairePool;
  readonly ownerInfo: Record<string, unknown>;
};

export type CreateLikertQuestionnaire = {
  readonly uuid: string;
  readonly respondentId: string;
  readonly pool: v.InferOutput<typeof LikertQuestionPoolSchema>;
  readonly ownerInfo: Record<string, unknown>;
};

/** Поля payload событий анкеты. */
type QuestionnaireRef = {
  readonly questionnaireId: string;
  readonly respondentId: string;
  readonly kind: 'standard' | 'likert';
  readonly ownerInfo: Record<string, unknown>;
};

export const QuestionnaireArDef = AggregateDef.define({
  name: 'questionnaire',
  label: 'Анкета',
  description:
    'Анкета респондента: приглашение, заполнение вопросов, завершение или прерывание.',
  state: QuestionnaireStateSchema,
  statuses: {
    invited: { label: 'Приглашена' },
    in_progress: { label: 'Заполняется' },
    completed: { label: 'Завершена' },
    abandoned: { label: 'Прервана' },
  },
  transitions: {
    start: {
      from: ['invited'],
      to: 'in_progress',
      rejects: {
        in_progress: QuestionnaireErrors.NOT_INVITED,
        completed: QuestionnaireErrors.NOT_INVITED,
        abandoned: QuestionnaireErrors.NOT_INVITED,
      },
    },
    decline: {
      from: ['invited'],
      to: 'abandoned',
      rejects: {
        in_progress: QuestionnaireErrors.NOT_INVITED,
        completed: QuestionnaireErrors.NOT_INVITED,
        abandoned: QuestionnaireErrors.NOT_INVITED,
      },
    },
    abandon: {
      from: ['invited', 'in_progress'],
      to: 'abandoned',
      rejects: {
        completed: NOT_ACTIVE,
        abandoned: NOT_ACTIVE,
      },
    },
    complete: {
      from: ['in_progress'],
      to: 'completed',
      rejects: {
        invited: NOT_IN_PROGRESS,
        completed: NOT_IN_PROGRESS,
        abandoned: NOT_IN_PROGRESS,
      },
    },
  },
  events: QuestionnaireEvents,
  errors: QuestionnaireErrors,
});

type QuestionnaireEvent = EventsOf<typeof QuestionnaireArDef>;

/**
 * Анкета респондента. Жизненный цикл — в `QuestionnaireArDef.transitions`;
 * ответы — через `change`.
 */
export class QuestionnaireAr extends Aggregate<
  typeof QuestionnaireArDef,
  QuestionnaireView
> {
  private readonly engine: QuestionnaireEngine;

  private constructor(
    state: QuestionnaireState,
    events: readonly QuestionnaireEvent[] = [],
  ) {
    super(QuestionnaireArDef, state, events);
    if (
      this.state.status === 'abandoned' &&
      this.state.abandonReason === undefined
    ) {
      // biome-ignore lint/plugin: нарушен инвариант «abandoned ⇒ abandonReason» записи — это дефект данных, а не отказ операции
      throw new Error(
        `Анкета ${this.state.uuid}: статус abandoned без причины прерывания`,
      );
    }
    this.engine = buildEngine(this.state);
  }

  /** Создание обычной анкеты: сразу в работе, первый вопрос, событие `started`. */
  static createStandard(
    input: CreateStandardQuestionnaire,
    at: Timestamp,
  ): Result<QuestionnaireAr, never> {
    const pool = v.parse(QuestionnairePoolSchema, input.pool);
    const first = firstQuestion(new QuestionnaireEngine(pool.questions));
    const state: QuestionnaireState = {
      ...QuestionnaireAr.newState(input.uuid, at),
      kind: 'standard',
      respondentId: input.respondentId,
      status: 'in_progress',
      currentQuestionCode: first.questionCode,
      answers: [],
      questionPool: pool,
      ownerInfo: input.ownerInfo,
      completedAt: null,
    };
    return ok(
      new QuestionnaireAr(state, [
        QuestionnaireEvents.started.make(refOf(state)),
      ]),
    );
  }

  /** Создание likert-анкеты: приглашение без текущего вопроса, событие `invited`. */
  static createLikert(
    input: CreateLikertQuestionnaire,
    at: Timestamp,
  ): Result<QuestionnaireAr, never> {
    const pool = v.parse(LikertQuestionPoolSchema, input.pool);
    const state: QuestionnaireState = {
      ...QuestionnaireAr.newState(input.uuid, at),
      kind: 'likert',
      respondentId: input.respondentId,
      status: 'invited',
      currentQuestionCode: null,
      answers: [],
      questionPool: pool,
      ownerInfo: input.ownerInfo,
      completedAt: null,
    };
    return ok(
      new QuestionnaireAr(state, [
        QuestionnaireEvents.invited.make(refOf(state)),
      ]),
    );
  }

  /** Восстановление из хранилища — запись разобрана `QuestionnaireArDef.state`. */
  static restore(snapshot: QuestionnaireState): QuestionnaireAr {
    return new QuestionnaireAr(snapshot);
  }

  // ── Вопросы ──

  /** Респондент ли пользователь. */
  isOf(userId: string): boolean {
    return this.state.respondentId === userId;
  }

  /** Открыта ли анкета: приглашена или заполняется (не завершена и не прервана). */
  isOpen(): boolean {
    return (
      this.state.status === 'invited' || this.state.status === 'in_progress'
    );
  }

  /** Простой в мс от последней активности; флаги напоминаний его не сдвигают. */
  idleFor(at: Timestamp): number {
    return at - this.lastActivityAt();
  }

  /**
   * Нужно ли напоминание: анкета в работе, достигнута ступень простоя (сутки,
   * неделя), а её флага нет. По простою анкета не закрывается.
   */
  needsSweep(at: Timestamp): boolean {
    return this.dueReminder(at) !== undefined;
  }

  /** Анкета наружу — без данных владельца. */
  override view(): QuestionnaireView {
    const { ownerInfo, ...view } = structuredClone(this.state);
    return view;
  }

  /** Анкета глазами респондента (ответ «под сценарий», D-72). */
  respondentView(): RespondentView {
    const { uuid, kind, status, questionPool: pool } = this.state;
    const view: RespondentView = {
      questionnaireId: uuid,
      kind,
      status,
      ...(pool.inviteText !== undefined && { inviteText: pool.inviteText }),
      ...(pool.whyText !== undefined && { whyText: pool.whyText }),
      ...(status === 'completed' &&
        pool.completionText !== undefined && {
          completionText: pool.completionText,
        }),
    };
    if (status !== 'in_progress') return view;
    const { question, ...progress } = this.current();
    const code = question.questionCode;
    const answer = this.answerOf(code);
    return {
      ...view,
      question: {
        code,
        kind:
          question.type === 'text'
            ? 'text'
            : question.multiple
              ? 'multiple'
              : 'single',
        text: question.question,
        options:
          question.type === 'text'
            ? []
            : question.answers.map((a) => ({
                code: a.answerCode,
                label: a.answer,
                ...(a.withText === true && { withText: true as const }),
              })),
        index: progress.index,
        total: progress.total,
        ...(answer !== undefined && {
          answer: {
            codes: question.type === 'text' ? [] : answer.answerCode.split(','),
            ...(answer.answerText !== undefined && { text: answer.answerText }),
          },
        }),
        ...(this.state.awaitingClarification && { clarifying: true as const }),
        ...(this.engine.getPrevious(code, this.state.answers) !== null && {
          hasPrevious: true as const,
        }),
      },
    };
  }

  /**
   * Ответы подписями по вопросам маршрута в порядке пула — только вопросы с
   * ответом: выбор — подписи вариантов в порядке кодов записи, `answerText` —
   * в `text`; у текстового вопроса `choices` пуст.
   */
  answered(): AnsweredQuestionVo[] {
    return this.engine.route(this.state.answers).flatMap((code) => {
      const answer = this.answerOf(code);
      if (answer === undefined) return [];
      const question = this.engine.getRequiredByCode(code);
      const choices =
        question.type === 'text'
          ? []
          : answer.answerCode
              .split(',')
              .map(
                (choice) =>
                  question.answers.find((a) => a.answerCode === choice)
                    ?.answer ?? choice,
              );
      return [
        {
          question: question.question,
          choices,
          ...(answer.answerText !== undefined && { text: answer.answerText }),
        },
      ];
    });
  }

  /**
   * Ответы завершённой анкеты курса (`ownerInfo.courseId` — известный ключ
   * владельца); анкета не завершена или без курса — нет.
   */
  courseAnswers(): CourseAnswersView | undefined {
    const { uuid, ownerInfo, completedAt } = this.state;
    const courseId = ownerInfo.courseId;
    if (completedAt === null || typeof courseId !== 'string') return undefined;
    return {
      questionnaireId: uuid,
      courseId,
      completedAt,
      answers: this.answered(),
    };
  }

  // ── Переходы ──

  /** Запуск приглашённой анкеты: первый вопрос, флаги простоя сброшены. */
  start(
    at: Timestamp,
  ): Result<void, RejectOf<typeof QuestionnaireArDef, 'start'>> {
    return this.transition('start', at, (draft) => {
      delete draft.continueReinvitedAt;
      delete draft.continueInvitedAt;
      draft.currentQuestionCode = firstQuestion(this.engine).questionCode;
      return ok();
    });
  }

  /** Отказ от приглашения: причина `by_user`, событие `reason: declined`. */
  decline(
    at: Timestamp,
  ): Result<void, RejectOf<typeof QuestionnaireArDef, 'decline'>> {
    return this.transition('decline', at, (draft, emit) => {
      draft.abandonReason = 'by_user';
      emit(
        QuestionnaireEvents.abandoned.make({
          ...this.ref(),
          reason: 'declined',
        }),
      );
      return ok();
    });
  }

  /**
   * Прерывание анкеты респондентом (причина `by_user`; `timeout` — только у
   * лежащих записей): повтор на `abandoned` — Ok без события.
   */
  abandon(
    at: Timestamp,
  ): Result<void, RejectOf<typeof QuestionnaireArDef, 'abandon'>> {
    if (this.state.status === 'abandoned') return ok();
    return this.transition('abandon', at, (draft, emit) => {
      draft.abandonReason = 'by_user';
      emit(
        QuestionnaireEvents.abandoned.make({
          ...this.ref(),
          reason: 'by_user',
        }),
      );
      return ok();
    });
  }

  /**
   * Ответ на текущий вопрос по его коду. Порядок отказов: статус, «текущий ли
   * вопрос», затем ветка по шагу уточнения. Вне шага запись вопроса
   * заменяется на месте, ответы вне нового маршрута снимаются; выбор варианта
   * с `withText` включает шаг. На шаге строка — уточнение. Отклонённый ответ
   * состояние не меняет.
   */
  answer(at: Timestamp, input: QuestionnaireAnswer): Result<void, AnswerError> {
    if (this.state.status !== 'in_progress') return NOT_IN_PROGRESS.err();
    const { question } = this.current();
    const code = question.questionCode;
    if (input.questionCode !== code) return QUESTION_NOT_CURRENT.err();
    if (this.state.awaitingClarification) {
      return this.clarify(at, code, input.answer);
    }
    const multiple = question.type === 'choice' && question.multiple;
    const raw =
      multiple && typeof input.answer !== 'string'
        ? [...new Set(input.answer)]
        : input.answer;
    const parsed = v.safeParse(this.engine.buildValidationSchema(code), raw);
    if (!parsed.success) return INVALID_ANSWER.err();

    const entry =
      question.type === 'text'
        ? this.entry(question, at, 'text', String(parsed.output))
        : this.entry(
            question,
            at,
            multiple
              ? (parsed.output as string[]).join(',')
              : String(parsed.output),
          );
    const answers = this.engine.retainOnRoute(this.withEntry(entry));
    if (this.needsClarification(question, entry)) {
      return this.change(at, (draft) => {
        delete draft.continueReinvitedAt;
        delete draft.continueInvitedAt;
        draft.answers = answers;
        draft.awaitingClarification = true;
        return ok();
      });
    }
    return this.proceed(at, code, answers);
  }

  /**
   * Возврат к предыдущему вопросу маршрута. Ответы не меняются, шаг уточнения
   * снимается. Порядок отказов: статус, «текущий ли вопрос», «есть ли
   * предыдущий».
   */
  goBack(
    at: Timestamp,
    input: QuestionnaireNavigation,
  ): Result<void, GoBackError> {
    if (this.state.status !== 'in_progress') return NOT_IN_PROGRESS.err();
    const { question } = this.current();
    const code = question.questionCode;
    if (input.questionCode !== code) return QUESTION_NOT_CURRENT.err();
    const previous = this.engine.getPrevious(code, this.state.answers);
    if (previous === null) return NO_PREVIOUS_QUESTION.err();
    return this.change(at, (draft) => {
      delete draft.continueReinvitedAt;
      delete draft.continueInvitedAt;
      delete draft.awaitingClarification;
      draft.currentQuestionCode = previous.questionCode;
      return ok();
    });
  }

  /** Пропуск ожидаемого уточнения без текста: дальше — следующий или завершение. */
  skipClarification(
    at: Timestamp,
    input: QuestionnaireNavigation,
  ): Result<void, SkipClarificationError> {
    if (this.state.status !== 'in_progress') return NOT_IN_PROGRESS.err();
    const { question } = this.current();
    const code = question.questionCode;
    if (input.questionCode !== code) return QUESTION_NOT_CURRENT.err();
    if (!this.state.awaitingClarification) {
      return CLARIFICATION_NOT_PENDING.err();
    }
    return this.proceed(at, code, this.state.answers);
  }

  /**
   * Оставить прежний ответ текущего вопроса без правок: запись не меняется,
   * дальше — следующий вопрос маршрута или завершение.
   */
  keepAnswer(
    at: Timestamp,
    input: QuestionnaireNavigation,
  ): Result<void, KeepAnswerError> {
    if (this.state.status !== 'in_progress') return NOT_IN_PROGRESS.err();
    const { question } = this.current();
    const code = question.questionCode;
    if (input.questionCode !== code) return QUESTION_NOT_CURRENT.err();
    if (this.state.awaitingClarification || this.answerOf(code) === undefined) {
      return NO_ANSWER_TO_KEEP.err();
    }
    return this.proceed(at, code, this.state.answers);
  }

  /**
   * Ступень простоя: напоминание продолжить анкету через сутки и через неделю
   * простоя — флаг ступени и событие `continueInvite`; `updatedAt` не
   * сдвигается. Анкета не закрывается; ступени нет — Ok без записи.
   */
  sweepIdle(at: Timestamp): Result<void, never> {
    const due = this.dueReminder(at);
    if (due === undefined) return ok();
    return this.change(this.lastActivityAt(), (draft, emit) => {
      draft[due] = at;
      emit(QuestionnaireEvents.continueInvite.make(this.ref()));
      return ok();
    });
  }

  // ── Внутреннее ──

  /**
   * Флаг напоминания, которое пора отправить: ступени — от старшей (неделя,
   * затем сутки); у анкеты не в работе и у отправленной ступени — нет.
   */
  private dueReminder(
    at: Timestamp,
  ): 'continueInvitedAt' | 'continueReinvitedAt' | undefined {
    if (this.state.status !== 'in_progress') return undefined;
    const idle = this.idleFor(at);
    if (idle >= REINVITE_AFTER_IDLE_MS) {
      return this.state.continueReinvitedAt === undefined
        ? 'continueReinvitedAt'
        : undefined;
    }
    if (idle >= INVITE_AFTER_IDLE_MS) {
      return this.state.continueInvitedAt === undefined
        ? 'continueInvitedAt'
        : undefined;
    }
    return undefined;
  }

  /**
   * Уточнение на шаге: непустая строка — в `answerText` записи текущего
   * вопроса; `answerCode` и `answeredAt` остаются от выбора.
   */
  private clarify(
    at: Timestamp,
    code: string,
    text: QuestionnaireAnswer['answer'],
  ): Result<void, AnswerError> {
    if (typeof text !== 'string' || text === '') return INVALID_ANSWER.err();
    const answers = this.state.answers.map((a) =>
      a.questionCode === code ? { ...a, answerText: text } : a,
    );
    return this.proceed(at, code, answers);
  }

  /**
   * Общий путь `answer`, `skipClarification`, `keepAnswer`: шаг уточнения
   * снят, текущим — следующий вопрос маршрута; его нет — завершение.
   */
  private proceed(
    at: Timestamp,
    code: string,
    answers: AnswerVo[],
  ): Result<void, ErrorOf<typeof NOT_IN_PROGRESS>> {
    const next = this.engine.getNextQuestion(code, answers);
    if (next !== null) {
      return this.change(at, (draft) => {
        delete draft.continueReinvitedAt;
        delete draft.continueInvitedAt;
        delete draft.awaitingClarification;
        draft.answers = answers;
        draft.currentQuestionCode = next.questionCode;
        return ok();
      });
    }
    return this.transition('complete', at, (draft, emit) => {
      delete draft.continueReinvitedAt;
      delete draft.continueInvitedAt;
      delete draft.awaitingClarification;
      draft.answers = answers;
      draft.currentQuestionCode = null;
      draft.completedAt = at;
      emit(this.completedEvent(answers));
      return ok();
    });
  }

  /**
   * Запись ответа на вопрос. Ключ `sensitive: true` — только у помеченного
   * вопроса; у открытого ключа нет (форма лежащих записей та же).
   */
  private entry(
    question: Question,
    at: Timestamp,
    answerCode: string,
    answerText?: string,
  ): AnswerVo {
    const base = {
      questionCode: question.questionCode,
      answerCode,
      ...(answerText !== undefined && { answerText }),
      answeredAt: at,
    };
    return question.sensitive === true ? { ...base, sensitive: true } : base;
  }

  /** Ответы с записью `entry`: замена на месте или добавление в конец. */
  private withEntry(entry: AnswerVo): AnswerVo[] {
    const { answers } = this.state;
    const idx = answers.findIndex((a) => a.questionCode === entry.questionCode);
    if (idx === -1) return [...answers, entry];
    return answers.map((a, i) => (i === idx ? entry : a));
  }

  /** Выбран ли вариант, требующий уточнения (`withText`). */
  private needsClarification(question: Question, entry: AnswerVo): boolean {
    if (question.type !== 'choice') return false;
    const codes = entry.answerCode.split(',');
    return question.answers.some(
      (a) => a.withText === true && codes.includes(a.answerCode),
    );
  }

  /** Запись ответа вопроса; у согласованной записи — не больше одной. */
  private answerOf(code: string): AnswerVo | undefined {
    return this.state.answers.find((a) => a.questionCode === code);
  }

  private completedEvent(answers: AnswerVo[]): QuestionnaireEvent {
    if (this.state.kind === 'likert') {
      return QuestionnaireEvents.completed.make({
        ...refOf(this.state),
        likertScores: this.likertScores(answers),
      });
    }
    return QuestionnaireEvents.completed.make(refOf(this.state));
  }

  /** Средневзвешенные баллы по подкатегориям: Σ(ответ × вес) / Σ(вес). */
  private likertScores(answers: AnswerVo[]): LikertScore[] {
    if (this.state.kind !== 'likert') return [];
    const questions = new Map(
      this.state.questionPool.questions.map((q) => [q.questionCode, q]),
    );
    const groups = new Map<
      string,
      {
        category: string;
        subcategory: string;
        weighted: number;
        weight: number;
      }
    >();
    for (const answer of answers) {
      const question = questions.get(answer.questionCode);
      if (question === undefined) continue;
      const score = Number(answer.answerCode);
      if (!Number.isFinite(score)) continue;
      const { category, subcategory, weight } = (question as LikertQuestion)
        .likertMapping;
      const key = `${category}\u0000${subcategory}`;
      const group = groups.get(key) ?? {
        category,
        subcategory,
        weighted: 0,
        weight: 0,
      };
      group.weighted += score * weight;
      group.weight += weight;
      groups.set(key, group);
    }
    const scores = [...groups.values()]
      .filter((group) => group.weight > 0)
      .map((group) => ({
        category: group.category,
        subcategory: group.subcategory,
        score: group.weighted / group.weight,
      }));
    return v.parse(v.array(LikertScoreSchema), scores);
  }

  /**
   * Текущий вопрос анкеты в работе и его место на маршруте ответов — одна
   * проверка для вида и всех операций. Вопрос вне пула или вне маршрута —
   * дефект записи: операция над ним молча сняла бы его ответ.
   */
  private current(): { question: Question; index: number; total: number } {
    const code = this.currentQuestionCode();
    const question = this.engine.getRequiredByCode(code);
    const progress = this.engine.getProgress(code, this.state.answers);
    if (progress === undefined) {
      // biome-ignore lint/plugin: текущий вопрос вне маршрута — дефект записи, а не отказ операции
      throw new Error(
        `Анкета ${this.state.uuid}: текущий вопрос ${code} вне маршрута ответов`,
      );
    }
    return { question, ...progress };
  }

  /** Код текущего вопроса; анкета в работе без вопроса — дефект записи. */
  private currentQuestionCode(): string {
    const code = this.state.currentQuestionCode;
    if (code === null) {
      // biome-ignore lint/plugin: нарушен инвариант «in_progress ⇒ currentQuestionCode» записи — это дефект данных, а не отказ операции
      throw new Error(
        `Анкета ${this.state.uuid}: статус in_progress без текущего вопроса`,
      );
    }
    return code;
  }

  private lastActivityAt(): Timestamp {
    return this.state.updatedAt ?? this.state.createdAt;
  }

  /** Чья анкета и чьи данные: с этим выходят события и строится задача респондента. */
  ref(): QuestionnaireRef {
    return refOf(this.state);
  }
}

function refOf<K extends QuestionnaireRef['kind']>(
  state: Extract<QuestionnaireState, { kind: K }>,
): QuestionnaireRef & { readonly kind: K } {
  return {
    questionnaireId: state.uuid,
    respondentId: state.respondentId,
    kind: state.kind,
    ownerInfo: state.ownerInfo,
  };
}

/** Первый вопрос пула; пул без показываемого вопроса — дефект данных. */
function firstQuestion(engine: QuestionnaireEngine): Question {
  const first = engine.getNextQuestion(null, []);
  if (first === null) {
    // biome-ignore lint/plugin: пул без первого вопроса — дефект данных, а не отказ операции
    throw new Error('Пул анкеты не содержит показываемого первого вопроса');
  }
  return first;
}

function buildEngine(state: QuestionnaireState): QuestionnaireEngine {
  if (state.kind === 'likert') {
    return new QuestionnaireEngine(
      (state.questionPool as LikertQuestionPool).questions.map(
        toChoiceQuestion,
      ),
    );
  }
  return new QuestionnaireEngine(
    (state.questionPool as QuestionnairePool).questions,
  );
}

function toChoiceQuestion(question: LikertQuestion): ChoiceQuestion {
  return {
    question: question.question,
    questionCode: question.questionCode,
    type: 'choice',
    multiple: false,
    answers: [...LIKERT_SCALE],
    ...(question.sensitive === true && { sensitive: true }),
  };
}
