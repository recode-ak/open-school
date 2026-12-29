import type { ContentSnapshot } from '@o-scl/domain/course/contract';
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
import { DAY_MS, STUDENT_GROUP_KEY } from '../student-group.const';
import type { StudentGroupKey } from '../student-group.types';
import { DEFAULT_IDLE_TERM_DAYS } from '../study-term';
import { StreamErrors } from './stream.errors';
import { StreamEvents } from './stream.events';
import { type StreamBegun, StreamState } from './stream.state';
import {
  START_DUE_AT,
  type StartDue,
  type StepPlace,
  type StreamEntry,
} from './stream.types';
import type { EditableField, StreamEdit } from './stream-edit.types';
import { StreamEditChange } from './stream-edit-change';

const {
  NOT_ENROLLING,
  NOT_ACTIVE,
  NOT_COMPLETED,
  ALREADY_ARCHIVED,
  CONTENT_NOT_SYNCABLE,
  ENROLLMENT_FIELDS_LOCKED,
  ENROLLMENT_KEY_CLOSED,
  IDLE_TERM_CLOSED,
  ARCHIVED_READONLY,
  POLIS_PENDING,
} = StreamErrors;

/**
 * За сколько до `topic.removeAt` напоминать выпускникам: двое суток. Зона
 * школы без перехода на летнее время — сутки равны 24 ч.
 */
const TOPIC_ANNOUNCE_LEAD_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Статусы, в которых снимок контента можно заменить (F-80). Это не
 * переход статуса, поэтому не в `transitions`.
 */
const SYNCABLE_STATUSES: readonly string[] = ['enrollment', 'active'];

/** Число шагов снимка: дубликат `stepId` считается один раз, как в `stepPlace`. */
function stepCount(snapshot: ContentSnapshot): number {
  return new Set(snapshot.flatMap((p) => p.lessons.flatMap((l) => l.stepIds)))
    .size;
}

/** Ключ снимка по значению: только поля схемы в фиксированном порядке. */
function snapshotKey(snapshot: ContentSnapshot): string {
  return JSON.stringify(
    snapshot.map((p) => [
      p.projectId,
      p.projectTitle,
      p.lessons.map((l) => [l.lessonId, l.lessonTitle, l.stepIds]),
    ]),
  );
}

export const StreamArDef = AggregateDef.define({
  name: 'stream',
  label: 'Поток',
  description:
    'Поток обучения по модулю курса: набор, занятия, завершение и архив.',
  state: StreamState,
  statuses: {
    enrollment: { label: 'Набор' },
    active: { label: 'Идёт' },
    completed: { label: 'Завершён' },
    archived: { label: 'В архиве' },
  },
  transitions: {
    activate: {
      from: ['enrollment'],
      to: 'active',
      rejects: {
        active: NOT_ENROLLING,
        completed: NOT_ENROLLING,
        archived: NOT_ENROLLING,
      },
    },
    complete: {
      from: ['active'],
      to: 'completed',
      rejects: {
        enrollment: NOT_ACTIVE,
        completed: NOT_ACTIVE,
        archived: NOT_ACTIVE,
      },
    },
    archive: {
      from: ['completed'],
      to: 'archived',
      rejects: {
        enrollment: NOT_COMPLETED,
        active: NOT_COMPLETED,
        archived: ALREADY_ARCHIVED,
      },
    },
  },
  events: StreamEvents,
  errors: StreamErrors,
});

export type StreamError = ErrorsOf<typeof StreamArDef>;
type StreamEvent = EventsOf<typeof StreamArDef>;
type Transition = keyof typeof StreamArDef.transitions;
/** Переходы, которые сначала записывает polis. */
type BegunTransition = Exclude<StreamBegun['action'], 'create'>;

/**
 * Поток наружу: state без кодового слова — вместо него признак
 * `requiresEnrollmentKey`. Сам ключ проверяет только зачисление. Тема и момент
 * её удаления, номер и те, кто запустил и завершил, наружу не отдаются. Срок
 * без занятий — всегда действующий: потребитель умолчания не знает.
 */
export const StreamView = v.object({
  ...v.omit(StreamState, [
    'enrollmentKey',
    'topic',
    'topicRemovedAt',
    'idleTermDays',
    'launchedAt',
    'number',
    'launchedBy',
    'completedBy',
    'begun',
  ]).entries,
  requiresEnrollmentKey: F.boolean('Для зачисления нужно кодовое слово'),
  idleTermDays: F.int(
    'Срок без занятий в днях: свой срок потока или 30 по умолчанию',
  ),
});

export type StreamView = v.InferOutput<typeof StreamView>;

/** Карточка потока: кто, что и когда — без программы и описания. */
export const StreamCardVo = v.pick(StreamState, [
  'uuid',
  'title',
  'moduleId',
  'mentorId',
  'schoolId',
  'status',
  'startDate',
  'completedAt',
]);

export type StreamCard = v.InferOutput<typeof StreamCardVo>;

/**
 * Вход создания: поля state, которые задаёт вызывающий; статус — всегда набор,
 * номер обязателен: без него нет имени в polis.
 * Следы темы и завершения ставит только переход Ar.
 */
export type CreateStream = Omit<
  StreamState,
  | 'status'
  | 'createdAt'
  | 'updatedAt'
  | 'version'
  | 'completedAt'
  | 'topic'
  | 'topicRemovedAt'
  | 'launchedAt'
  | 'launchedBy'
  | 'completedBy'
  | 'number'
  | 'begun'
> & { readonly number: number };

/**
 * Место темы потока в сообществе: ключ группы студентов и ссылка на тему.
 * Его читают реакция сообщества и уведомление в место; живой темы нет — нет и
 * места.
 */
export type StreamTopicPlace = {
  readonly community: StudentGroupKey;
  readonly topic: string;
};

/** Исходы переходов темы: тот же вызов второй раз ничего не меняет. */
type TopicChange = 'attached' | 'announced' | 'removed' | 'unchanged';

export type { StreamEdit } from './stream-edit.types';

/**
 * Отказ правки: архив не меняется, дата заперта после набора, слово и срок
 * без занятий — после завершения.
 */
type EditReject =
  | ErrorOf<typeof ARCHIVED_READONLY>
  | ErrorOf<typeof ENROLLMENT_FIELDS_LOCKED>
  | ErrorOf<typeof ENROLLMENT_KEY_CLOSED>
  | ErrorOf<typeof IDLE_TERM_CLOSED>;

/** Кодовое слово наружу — только из query чтения права правки. */
export type EnrollmentKeyView = { readonly enrollmentKey?: string };

/**
 * Агрегат Stream — учебный поток.
 *
 * Жизненный цикл (правила — в `StreamArDef.transitions`): набор → идёт →
 * завершён → архив. Завершение требует исходов у всех студентов — это
 * инвариант двух агрегатов (`StreamRules.rules.studentsSettled`).
 * Снимок контента отвечает на вопросы студента: первый шаг, место шага.
 */
export class StreamAr extends Aggregate<typeof StreamArDef, StreamView> {
  private constructor(state: StreamState, events?: readonly StreamEvent[]) {
    super(StreamArDef, state, events);
  }

  /**
   * Новый поток сразу в наборе: создание и открытие набора — один факт,
   * событие `created`.
   */
  static create(input: CreateStream, at: Timestamp): Result<StreamAr, never> {
    const state: StreamState = {
      ...StreamAr.newState(input.uuid, at),
      ...input,
      status: 'enrollment',
    };
    const created = StreamEvents.created.make({
      streamId: input.uuid,
      moduleId: input.moduleId,
    });
    return ok(new StreamAr(state, [created]));
  }

  /**
   * Новый поток, которого ждёт polis: «начато» без события — оно уйдёт с
   * `confirmCreate`. До тех пор поток видит только разбор (`isUnconfirmed`).
   */
  static createBegun(
    input: CreateStream,
    at: Timestamp,
  ): Result<StreamAr, never> {
    const state: StreamState = {
      ...StreamAr.newState(input.uuid, at),
      ...input,
      status: 'enrollment',
      begun: { action: 'create', at, by: input.mentorId, calledAt: at },
    };
    return ok(new StreamAr(state));
  }

  /** Восстановление из хранилища — запись разобрана `StreamArDef.state`. */
  static restore(snapshot: StreamState): StreamAr {
    return new StreamAr(snapshot);
  }

  // ── Вопросы ──

  /** Ведёт ли поток этот ментор. */
  isMentoredBy(userId: string): boolean {
    return this.state.mentorId === userId;
  }

  /**
   * Первый шаг потока: первый шаг первого урока, в котором шаги есть.
   * `undefined` — в потоке нет шагов.
   */
  firstStepId(): string | undefined {
    for (const project of this.state.contentSnapshot) {
      for (const lesson of project.lessons) {
        if (lesson.stepIds.length > 0) return lesson.stepIds[0];
      }
    }
    return undefined;
  }

  /** Копия потока: посмотреть, что станет после перемены, не меняя его. */
  copy(): StreamAr {
    return StreamAr.restore(structuredClone(this.state));
  }

  /** Допустим ли запуск в текущем статусе — по `StreamArDef.transitions.activate.from`. */
  canActivate(): boolean {
    return this.allows('activate');
  }

  /** Допустимо ли завершение в текущем статусе. */
  canComplete(): boolean {
    return this.allows('complete');
  }

  /** Допустим ли перенос в архив в текущем статусе. */
  canArchive(): boolean {
    return this.allows('archive');
  }

  /**
   * Поток в наборе: студент может записаться. Сегодня совпадает с
   * `canActivate()`, но смысл другой (запись студента, а не запуск).
   */
  isEnrolling(): boolean {
    return this.canActivate();
  }

  /**
   * Вид входа для записи: в наборе — зачисление, идущий — заявка ментору;
   * завершённый и архивный не принимают. Одно знание для правила
   * `streamOpen` и выбора вида при создании записи.
   */
  entry(): StreamEntry {
    if (this.isEnrolling()) return 'enrollment';
    if (this.isRunning()) return 'request';
    return 'closed';
  }

  /** Тексты потока правятся, пока он не в архиве. */
  isDescriptionEditable(): boolean {
    return this.state.status !== 'archived';
  }

  /** Дата старта правится только в наборе. */
  isStartEditable(): boolean {
    return this.isEnrolling();
  }

  /** Кодовое слово правится в наборе и пока поток идёт. */
  isEnrollmentKeyEditable(): boolean {
    return this.isEnrolling() || this.state.status === 'active';
  }

  /** Срок без занятий меняется, пока поток в работе: набор или идёт. */
  isIdleTermEditable(): boolean {
    return this.isInProgress();
  }

  /** Срок без занятий в днях: свой срок потока, нет — 30. Одно место умолчания. */
  idleTermDays(): number {
    return this.state.idleTermDays ?? DEFAULT_IDLE_TERM_DAYS;
  }

  /** Кодовое слово для query чтения права правки: нет — поля в ответе нет. */
  enrollmentKeyView(): EnrollmentKeyView {
    const { enrollmentKey } = this.state;
    return enrollmentKey === undefined ? {} : { enrollmentKey };
  }

  /** Поток идёт: запущен и ещё не завершён; набор — не «идёт». */
  isRunning(): boolean {
    return this.state.status === 'active';
  }

  /**
   * Поток в работе: идёт набор или учёба (не завершён и не в архиве).
   * Участие в группе студентов интересует только такие потоки.
   */
  isInProgress(): boolean {
    return this.state.status === 'enrollment' || this.state.status === 'active';
  }

  /** Проведён: стартовал, набор не считается (`active`, `completed`, `archived`). */
  isConducted(): boolean {
    return this.state.status !== 'enrollment';
  }

  /** Принадлежит ли поток школе. */
  belongsToSchool(schoolId: string): boolean {
    return this.state.schoolId === schoolId;
  }

  /** Модуль, по которому идёт поток. */
  moduleId(): string {
    return this.state.moduleId;
  }

  /** Школа, в которой идёт поток. */
  schoolId(): string {
    return this.state.schoolId;
  }

  /** Ментор, ведущий поток. */
  mentorId(): string {
    return this.state.mentorId;
  }

  /** Номер потока в школе; `undefined` — заведён до того, как номер хранят. */
  number(): number | undefined {
    return this.state.number;
  }

  /** Кто запустил поток; `undefined` — не запущен или запущен до поля. */
  launchedBy(): string | undefined {
    return this.state.launchedBy;
  }

  /** Кто завершил поток; `undefined` — не завершён или завершён до поля. */
  completedBy(): string | undefined {
    return this.state.completedBy;
  }

  /** Поток завершён, и архивный тоже. */
  isFinished(): boolean {
    return !this.isInProgress();
  }

  /** Что студент получит на выходе; пусто или не задано — `undefined`. */
  promisedResult(): string | undefined {
    return this.state.result?.trim() || undefined;
  }

  /** Принимает ли поток введённое кодовое слово; слова у потока нет — принимает любое. */
  acceptsEnrollmentKey(key?: string): boolean {
    const expected = this.state.enrollmentKey;
    return expected === undefined || expected === key;
  }

  /**
   * Момент `at` — момент запуска потока: так запись студента узнаёт, что
   * учится с запуска (записан до него). Поток не запущен или запущен до поля
   * `launchedAt` — нет.
   */
  isLaunchedAt(at: Timestamp | undefined): boolean {
    const { launchedAt } = this.state;
    return launchedAt !== undefined && launchedAt === at;
  }

  /**
   * Момент последней смены кодового слова: граница счёта неверных попыток
   * `undefined` — слово не меняли.
   */
  enrollmentKeyChangedAt(): Timestamp | undefined {
    return this.state.enrollmentKeyChangedAt;
  }

  /** Есть ли шаг в снимке контента потока. */
  hasStep(stepId: string): boolean {
    return this.state.contentSnapshot.some((project) =>
      project.lessons.some((lesson) => lesson.stepIds.includes(stepId)),
    );
  }

  /**
   * Шаги запрошенных уроков по снимку: `lessonId → stepIds` в порядке запроса;
   * урока нет в снимке — нет и ключа.
   */
  lessonSteps(lessonIds: readonly string[]): ReadonlyMap<string, string[]> {
    const inSnapshot = new Map(
      this.state.contentSnapshot.flatMap((project) =>
        project.lessons.map((lesson) => [lesson.lessonId, lesson.stepIds]),
      ),
    );
    const result = new Map<string, string[]>();
    for (const lessonId of lessonIds) {
      const stepIds = inSnapshot.get(lessonId);
      if (stepIds !== undefined) result.set(lessonId, [...stepIds]);
    }
    return result;
  }

  /**
   * Шаги снимка после `stepId` в порядке обхода проектов и уроков. Дубликат
   * считается по первому вхождению, как в `stepPlace` и `stepCount`. Шага нет —
   * пусто.
   */
  stepsAfter(stepId: string): readonly string[] {
    const order = [
      ...new Set(
        this.state.contentSnapshot.flatMap((project) =>
          project.lessons.flatMap((lesson) => lesson.stepIds),
        ),
      ),
    ];
    const index = order.indexOf(stepId);
    return index === -1 ? [] : order.slice(index + 1);
  }

  /**
   * Место шага в снимке контента: следующий шаг (по порядку обхода проектов
   * и уроков), урок и проект шага, последний ли он в уроке, последний ли
   * урок в проекте. `undefined` — шага в снимке нет.
   */
  stepPlace(stepId: string): StepPlace | undefined {
    const order = this.state.contentSnapshot.flatMap((project) =>
      project.lessons.flatMap((lesson) => lesson.stepIds),
    );
    const index = order.indexOf(stepId);
    if (index === -1) return undefined;
    const nextStepId = order[index + 1];
    for (const project of this.state.contentSnapshot) {
      for (const [li, lesson] of project.lessons.entries()) {
        const at = lesson.stepIds.indexOf(stepId);
        if (at === -1) continue;
        return {
          ...(nextStepId !== undefined && { nextStepId }),
          lessonId: lesson.lessonId,
          projectId: project.projectId,
          lastInLesson: at === lesson.stepIds.length - 1,
          lastLessonInProject: li === project.lessons.length - 1,
        };
      }
    }
    return undefined;
  }

  /**
   * Состояние наружу: копия без кодового слова и момента его смены (внутренняя
   * граница счёта попыток), с признаком наличия слова. Тема и момент её
   * удаления наружу не отдаются: в handle — id группы. Момент запуска — тоже:
   * он нужен правилу простоя (`isLaunchedAt`), а не экранам.
   */
  override view(): StreamView {
    const {
      enrollmentKey,
      enrollmentKeyChangedAt,
      topic,
      topicRemovedAt,
      launchedAt,
      number,
      launchedBy,
      completedBy,
      begun,
      ...rest
    } = structuredClone(this.state);
    return {
      ...rest,
      requiresEnrollmentKey: Boolean(enrollmentKey),
      idleTermDays: this.idleTermDays(),
    };
  }

  /** Карточка потока: без программы и описания. */
  card(): StreamCard {
    const { uuid, title, moduleId, mentorId, schoolId, ...rest } = this.state;
    const { status, startDate, completedAt } = rest;
    return {
      uuid,
      title,
      moduleId,
      mentorId,
      schoolId,
      status,
      startDate,
      ...(completedAt !== undefined && { completedAt }),
    };
  }

  /**
   * Потоку нужна тема: он в работе, темы нет и её ещё не удаляли. Повторный ER
   * по факту `created` тему не создаёт.
   */
  wantsTopic(): boolean {
    return (
      this.state.topic === undefined &&
      this.state.topicRemovedAt === undefined &&
      this.isInProgress()
    );
  }

  /** Тему удалил бот: основание `graduate` выпускников потока пропадает. */
  isTopicRemoved(): boolean {
    return this.state.topicRemovedAt !== undefined;
  }

  /**
   * День школы, с которого тему удаляет Job, — для текстов уведомлений и
   * экранов; живой темы или срока нет — нет и дня.
   */
  topicRemovalDay(day: SchoolDay): string | undefined {
    const removeAt = this.state.topic?.removeAt;
    return removeAt === undefined ? undefined : day.dayOf(removeAt);
  }

  /**
   * Пора ли удалять тему в момент `at`: срок записан и наступил. Статус не
   * смотрим — после завершения поток может уйти в архив раньше срока.
   */
  isTopicDue(at: Timestamp): boolean {
    const removeAt = this.state.topic?.removeAt;
    return removeAt !== undefined && at >= removeAt;
  }

  /**
   * Пора ли напомнить об удалении темы в момент `at`: тема жива, срок записан,
   * напоминания не было и до срока не больше `TOPIC_ANNOUNCE_LEAD_MS`. Статус
   * не смотрим — как и у удаления.
   */
  isTopicAnnounceDue(at: Timestamp): boolean {
    const topic = this.state.topic;
    if (topic?.removeAt === undefined || topic.announcedAt !== undefined) {
      return false;
    }
    return at >= topic.removeAt - TOPIC_ANNOUNCE_LEAD_MS && at < topic.removeAt;
  }

  /** Место живой темы в группе студентов; темы нет — нет и места. */
  topicPlace(): StreamTopicPlace | undefined {
    const topic = this.state.topic?.handle;
    return topic === undefined
      ? undefined
      : { community: STUDENT_GROUP_KEY, topic };
  }

  /**
   * Момент «пора запустить»: первый `START_DUE_AT` (UTC) не раньше начала
   * дня старта по зоне школы — первый прогон задания дня старта. С него задача
   * ментору ждёт.
   */
  startDueAt(day: SchoolDay): Timestamp {
    const { startDate } = this.state;
    // `dayOf` всегда отдаёт настоящий день, `startOf` для него определён.
    const dayStart = day.startOf(day.dayOf(startDate)) ?? startDate;
    const utc = new Date(dayStart);
    const due = Date.UTC(
      utc.getUTCFullYear(),
      utc.getUTCMonth(),
      utc.getUTCDate(),
      START_DUE_AT.hour,
      START_DUE_AT.minute,
    );
    return due >= dayStart ? due : due + DAY_MS;
  }

  /**
   * Пора ли запустить поток в момент `at`: поток в наборе и наступил момент
   * «пора» (`startDueAt`). Одно правило для задания дня старта, сверки задач,
   * реакции на перенос старта и признака чтения.
   */
  isStartDue(day: SchoolDay, at: Timestamp): boolean {
    return this.isEnrolling() && at >= this.startDueAt(day);
  }

  /**
   * «Пора запустить» для показа: `today` — день старта по зоне школы сегодня,
   * `past` — прошёл; не пора — `undefined`.
   */
  startDue(day: SchoolDay, at: Timestamp): StartDue | undefined {
    if (!this.isStartDue(day, at)) return undefined;
    return day.dayOf(at) === day.dayOf(this.state.startDate) ? 'today' : 'past';
  }

  /** Можно ли заменить снимок контента: поток в наборе или идёт. */
  canSyncContent(): boolean {
    return SYNCABLE_STATUSES.includes(this.state.status);
  }

  /** Действие, отданное polis и ещё не записанное; нет — поток свободен. */
  begun(): StreamBegun | undefined {
    return this.state.begun && { ...this.state.begun };
  }

  /**
   * Записано ли `begun`, начатое раньше: «начато» снимают и доведённому
   * действию, и отвергнутому. Узнаётся по моменту нажатия — им датировано всё,
   * что действие записывает. Кто нажал, поток не помнит: это знает polis.
   */
  hasDone({ action, at }: StreamBegun): boolean {
    switch (action) {
      case 'create':
        return !this.isUnconfirmed() && this.state.createdAt === at;
      case 'activate':
        return this.state.launchedAt === at;
      case 'complete':
        return this.state.completedAt === at;
    }
  }

  /** Новый поток, которого polis ещё не подтвердил: школа его не показывает. */
  isUnconfirmed(): boolean {
    return this.state.begun?.action === 'create';
  }

  /** Новый поток, который polis отверг: репозиторий его убирает. */
  isVoid(): boolean {
    return this.state.begun?.refused === true;
  }

  private allows(op: Transition): boolean {
    const from: readonly string[] = StreamArDef.transitions[op].from;
    return from.includes(this.state.status);
  }

  // ── Переходы ──

  /**
   * Начать переход `op`: дальше его шаги выполняет polis, а поток остаётся
   * прежним. Отказ самого перехода — уже здесь, до polis. Завершает его метод
   * перехода с тем же моментом `at`.
   */
  begin<K extends BegunTransition>(
    op: K,
    by: string,
    at: Timestamp,
  ): Result<
    void,
    ErrorOf<typeof POLIS_PENDING> | RejectOf<typeof StreamArDef, K>
  > {
    if (this.state.begun !== undefined) return POLIS_PENDING.err();
    // Возможен ли переход, отвечает он сам — на копии
    const tried = StreamAr.restore(structuredClone(this.state)).transition(
      op,
      at,
      () => ok(),
    );
    if (!tried.ok) return tried;
    this.changeBegun(at, (draft) => {
      draft.begun = { action: op, at, by, calledAt: at };
    });
    return ok();
  }

  /** polis зовут снова: разбор ждёт от этого времени. */
  noteCall(at: Timestamp): void {
    this.changeBegun(at, (draft) => {
      if (draft.begun !== undefined) draft.begun.calledAt = at;
    });
  }

  /**
   * polis отказал: «начато» снято, поток прежний. Нового потока без polis нет —
   * он становится пустым (`isVoid`). `reason` — нажавший отказа не видел:
   * уходит событие `actionCancelled`.
   */
  cancelBegun(at: Timestamp, reason?: string): void {
    const { begun, uuid: streamId, title: streamTitle } = this.state;
    this.changeBegun(at, (draft, emit) => {
      if (draft.begun?.action === 'create') draft.begun.refused = true;
      else delete draft.begun;
      if (begun === undefined || reason === undefined) return;
      const { action, by } = begun;
      const payload = { streamId, streamTitle, by, action, reason };
      emit(StreamEvents.actionCancelled.make(payload));
    });
  }

  /** polis подтвердил новый поток: он виден, событие `created` уходит. */
  confirmCreate(): void {
    const { begun, uuid, moduleId } = this.state;
    if (begun?.action !== 'create' || begun.refused) {
      // biome-ignore lint/plugin: ERR-01: недостижимо — подтверждают только поток из `createBegun`
      throw new Error(`Поток ${uuid}: подтверждать нечего`);
    }
    super.change(begun.at, (draft, emit) => {
      delete draft.begun;
      emit(StreamEvents.created.make({ streamId: uuid, moduleId }));
      return ok();
    });
  }

  /**
   * Запуск: набор → идёт, момент запуска `launchedAt` и кто запустил (`by`),
   * событие `launched` — один раз на поток.
   */
  activate(
    by: string,
    at: Timestamp,
  ): Result<void, RejectOf<typeof StreamArDef, 'activate'>> {
    return this.transition('activate', at, (draft, emit) => {
      draft.launchedAt = at;
      draft.launchedBy = by;
      emit(StreamEvents.launched.make({ streamId: this.state.uuid }));
      return ok();
    });
  }

  /**
   * Завершение: идёт → завершён. Исходы студентов проверяет правило. `removeAt`
   * — готовый момент, с которого Job удалит тему (его считает UC по сроку
   * школы): при живой теме он записывается в `topic`. Событие `completed` — без
   * срока и дня: их читают из состояния.
   */
  complete(
    by: string,
    at: Timestamp,
    removeAt: Timestamp,
  ): Result<void, RejectOf<typeof StreamArDef, 'complete'>> {
    return this.transition('complete', at, (draft, emit) => {
      draft.completedAt = at;
      draft.completedBy = by;
      if (draft.topic !== undefined) draft.topic.removeAt = removeAt;
      emit(StreamEvents.completed.make({ streamId: this.state.uuid }));
      return ok();
    });
  }

  /**
   * Привязка темы: `handle` пишет только ER создания потока, событие
   * `topicAttached` — повод приветствия в теме. Тот же handle — `unchanged`
   * без записи и события: повтор ничего не меняет.
   */
  attachTopic(handle: string, at: Timestamp): Result<TopicChange, never> {
    if (this.state.topic?.handle === handle) return ok('unchanged');
    return this.changeTopic(at, (draft, emit) => {
      draft.topic = { handle };
      emit(StreamEvents.topicAttached.make({ streamId: this.state.uuid }));
      return ok('attached');
    });
  }

  /**
   * Привязка снята без удаления: тема принадлежит другому чату, удалять её
   * нельзя. `topicRemovedAt` не ставится — выпускники остаются до пересмотра.
   * События нет: внешнего эффекта не было.
   */
  releaseTopic(at: Timestamp): Result<void, never> {
    if (this.state.topic === undefined) return ok();
    return this.changeTopic(at, (draft) => {
      delete draft.topic;
      return ok();
    });
  }

  /**
   * Напоминание об удалении темы: ставит `topic.announcedAt`, событие
   * `topicRemovalAnnounced` — повод личного сообщения. Не пора или уже
   * напомнили — `unchanged` без записи и события.
   */
  announceTopicRemoval(at: Timestamp): Result<TopicChange, never> {
    if (!this.isTopicAnnounceDue(at)) return ok('unchanged');
    return this.changeTopic(at, (draft, emit) => {
      if (draft.topic !== undefined) draft.topic.announcedAt = at;
      emit(
        StreamEvents.topicRemovalAnnounced.make({ streamId: this.state.uuid }),
      );
      return ok('announced');
    });
  }

  /**
   * Тему удалил бот: тема стирается, ставится факт `topicRemovedAt`,
   * событие `topicRemoved`. Повтор и поток без темы — `unchanged`: «удалённым»
   * он не становится.
   */
  markTopicRemoved(at: Timestamp): Result<TopicChange, never> {
    if (this.state.topic === undefined) return ok('unchanged');
    return this.changeTopic(at, (draft, emit) => {
      delete draft.topic;
      draft.topicRemovedAt = at;
      emit(StreamEvents.topicRemoved.make({ streamId: this.state.uuid }));
      return ok('removed');
    });
  }

  /** Архив: завершён → в архиве. */
  archive(
    at: Timestamp,
  ): Result<void, RejectOf<typeof StreamArDef, 'archive'>> {
    return this.transition('archive', at, () => ok());
  }

  /**
   * Замена снимка контента (F-80): событие `contentSynced` со счётчиками
   * шагов. Снимок совпадает по значению — `unchanged` без изменений.
   * Судьбу студентов решает `StreamContentSyncDcs` до вызова.
   */
  replaceContent(
    snapshot: ContentSnapshot,
    at: Timestamp,
  ): Result<'replaced' | 'unchanged', ErrorOf<typeof CONTENT_NOT_SYNCABLE>> {
    if (!this.canSyncContent()) return CONTENT_NOT_SYNCABLE.err();
    const before = this.state.contentSnapshot;
    if (snapshotKey(before) === snapshotKey(snapshot)) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.contentSnapshot = structuredClone(snapshot);
      emit(
        StreamEvents.contentSynced.make({
          streamId: this.state.uuid,
          moduleId: this.state.moduleId,
          stepsBefore: stepCount(before),
          stepsAfter: stepCount(snapshot),
        }),
      );
      return ok('replaced');
    });
  }

  /**
   * Правка потока: инвариант по статусу бьёт только по изменённому полю —
   * форма шлёт всё, что показала. В архиве не меняется ничего: присланное
   * поле — отказ, даже если значение прежнее. Замок по полю: дата старта —
   * только в наборе (`ENROLLMENT_FIELDS_LOCKED`), кодовое слово — в наборе
   * и пока поток идёт (`ENROLLMENT_KEY_CLOSED` в завершённом), срок без
   * занятий — пока поток в работе (`IDLE_TERM_CLOSED`); срок сравнивается с
   * действующим (`idleTermDays()`), а не с сырым полем. Отказ по
   * замку отменяет и тексты той же правки. Ничего не прислано —
   * `unchanged` при любом статусе; те же значения — `unchanged`: версия
   * и `updatedAt` не растут. Смена старта — событие `startRescheduled`
   * (повод сверить задачу «пора запустить»); у прочих полей событий нет:
   * новый срок действует со следующего обхода.
   */
  edit(
    change: StreamEdit,
    at: Timestamp,
  ): Result<'changed' | 'unchanged', EditReject> {
    const edit = StreamEditChange.of(change);
    const touched = edit.touchedFields();
    if (touched.length === 0) return ok('unchanged');
    if (!this.isDescriptionEditable()) return ARCHIVED_READONLY.err();
    const changed = touched.filter(
      (field) => edit.value(field) !== this.fieldValue(field),
    );
    if (changed.length === 0) return ok('unchanged');
    if (changed.includes('startDate') && !this.isStartEditable()) {
      return ENROLLMENT_FIELDS_LOCKED.err();
    }
    if (changed.includes('enrollmentKey') && !this.isEnrollmentKeyEditable()) {
      return ENROLLMENT_KEY_CLOSED.err();
    }
    if (changed.includes('idleTermDays') && !this.isIdleTermEditable()) {
      return IDLE_TERM_CLOSED.err();
    }
    return this.change(at, (draft, emit) => {
      for (const field of changed) {
        edit.writeField(draft, field, at);
      }
      if (changed.includes('startDate')) {
        emit(StreamEvents.startRescheduled.make({ streamId: this.state.uuid }));
      }
      return ok('changed');
    });
  }

  /** Текущее значение поля правки; срок без занятий — действующий. */
  private fieldValue(field: EditableField): string | Timestamp | undefined {
    return field === 'idleTermDays' ? this.idleTermDays() : this.state[field];
  }

  /** «Начато» не трогает другая перемена: до неё доводят или отменяют начатое. */
  protected override change<R extends Result<unknown, unknown>>(
    at: Timestamp,
    apply: (draft: StreamState, emit: (event: StreamEvent) => void) => R,
  ): R {
    if (this.state.begun !== undefined) this.failBegun('перемена');
    return super.change(at, apply);
  }

  /** Тема меняется и при «начатом»: polis о ней не знает, а в группе она уже есть. */
  private changeTopic<R extends Result<unknown, unknown>>(
    at: Timestamp,
    apply: (draft: StreamState, emit: (event: StreamEvent) => void) => R,
  ): R {
    return super.change(at, apply);
  }

  /**
   * Начатый переход завершается своим моментом и снимает «начато». Недоступный
   * прежнему потоку отвечает своим отказом, как и без «начатого».
   */
  protected override transition<
    K extends Transition,
    R extends Result<unknown, unknown>,
  >(
    op: K,
    at: Timestamp,
    apply: (draft: StreamState, emit: (event: StreamEvent) => void) => R,
  ) {
    const { begun } = this.state;
    const isOwn = begun?.action === op && begun.at === at;
    if (begun && !isOwn && this.allows(op)) this.failBegun(op);
    return super.transition(op, at, (draft, emit) => {
      delete draft.begun;
      return apply(draft, emit);
    });
  }

  private failBegun(what: string): never {
    const { action, at } = this.state.begun ?? {};
    // biome-ignore lint/plugin: ERR-01: недостижимо — операцию останавливает правило `noBegunStream`, задания берут свободные потоки
    throw new Error(
      `Поток ${this.uuid}: ${what}, а уже начато ${action} (${at})`,
    );
  }

  /** Перемена самого «начатого». */
  private changeBegun(
    at: Timestamp,
    apply: (draft: StreamState, emit: (event: StreamEvent) => void) => void,
  ): void {
    super.change(at, (draft, emit) => {
      apply(draft, emit);
      return ok();
    });
  }
}
