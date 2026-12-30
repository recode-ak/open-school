import {
  GetModulePlaceUcDef,
  GetModuleUcDef,
  ModuleErrors,
  type ModuleView,
} from '@o-scl/domain/course/contract';
import { ListScopeFactsUcDef } from '@o-scl/domain/peer-review/contract';
import {
  ActivateStreamUcDef,
  ApproveEnrollmentRequestUcDef,
  ArchiveStreamUcDef,
  CompleteStreamUcDef,
  DeclineEnrollmentRequestUcDef,
  DeclineReturnRequestUcDef,
  DropStudentUcDef,
  EnrollStudentUcDef,
  GetCompletionHoldsUcDef,
  GetGroupInviteUcDef,
  GetGroupStandingUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  ListStreamsUcDef,
  ReinstateStudentUcDef,
  RequestReturnUcDef,
  SetNextPreferenceUcDef,
  StreamErrors,
  type StreamWithRights,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import {
  NO_PAUSE,
  streamMembersOf,
  streamPolisOf,
} from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import { userOf, usersFound } from '@o-scl/fe-app/testing';
import {
  type AnyUseCaseDef,
  CoreErrors,
  type DomainError,
  ErrorDef,
  err,
  type OutputOf,
  ok,
} from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { StreamsTestSet } from './streams-test-set.test-kit';

// Мир тестов кода экранов потоков: что отвечают чтения и команды потоков.
// Права и признаки (`can*`, `isEnrolling`) приходят из ответа `getStream` как
// есть — тест их не вычисляет; команды двигают поток по таблице переходов
// домена. Запись и уход — по минимуму домена: слово сверяется строго, живая
// запись появляется и исчезает; прочие отказы тест задаёт сам. Попытки слова
// мир ведёт простым счётом: неверное слово — исход `wrong_key` с остатком,
// третье запирает запись на срок `LOCKED_UNTIL`, дальше — отказ; время мир не
// считает (окно и серию проверяет домен). Чтение попыток для экрана записи —
// в `EnrollWorld` (`streams-enroll-world.test-kit.ts`). Ссылку школы в группу
// студентов (`getGroupInvite`) мир отдаёт из `withGroupInvite` как есть:
// есть ли у человека основание, решает домен, экраны это не пересчитывают.
// Основание остаться в группе (`getGroupStanding`) — из `withGroupStanding`;
// без вызова чтение отказывает сбоем ядра.
// Заявки в идущий поток: `withRequests` — ждущие заявки потока (ответ
// `listEnrollmentRequests`, давние первыми, как отдаёт домен), чтение
// отказывает `ACCESS_DENIED`, если зритель не ментор потока
// (`canDecideRequests`; модератор — отказ, D-72); `approveEnrollmentRequest` и
// `declineEnrollmentRequest` убирают заявку из списка, решённую или чужую —
// `REQUEST_NOT_PENDING`.
// Верное слово в идущем потоке (`isEnrolling` false при `acceptsEntry`) даёт
// исход `requested` и запись-заявку в `records`.
// Возврат выбывшего: `canReinstate` приходит из `getStream` как есть (после
// activate мир оставляет его только ментору — `canDecideRequests`),
// `reinstateStudent` отвечает пустым успехом или отказом
// `withReinstateRefusal`; правила возврата тест не пересчитывает.
// Просьба вернуться: ушедшая запись зрителя — `withLeftRecord` (как ушёл и
// своя просьба в ответе `getStudentInStream`); `requestReturn` ставит
// ждущую просьбу на `RETURN_AT` или отказывает `withReturnRefusal`;
// прогресс своей записи (`getStudentProgress`) — `withOwnProgress`, без
// него чтение отказывает. Просьбы в списке заявок — `RequestSeed.return`;
// `declineReturnRequest` убирает строку, как решение по заявке.
// Имена и тексты вымышленные.

/** Зритель и ментор потоков. */
export const VIEWER = '00000000-0000-4000-8000-0000000a0001';
export const MENTOR = '00000000-0000-4000-8000-0000000a0002';
export const MENTOR_NAME = 'Алия Ментор';

/** Модуль потоков по умолчанию и его название. */
export const MODULE = '00000000-0000-4000-8000-0000000a0101';
export const MODULE_TITLE = 'Основы JavaScript';
/** Следующий модуль курса после модуля мира (`withNextModule`). */
export const NEXT_MODULE = '00000000-0000-4000-8000-0000000a0102';

/** Статус студента в составе потока — как в выходе `getStreamMembers`. */
export type MemberStatus = NonNullable<
  OutputOf<typeof GetStreamMembersUcDef>
>['students'][number]['status'];

/** Идентификатор потока по номеру. */
export const streamId = (n: number): string =>
  `00000000-0000-4000-8000-0000000b${String(n).padStart(4, '0')}`;

/** Студент потока мира по номеру в составе (`withMembers`) — `userId` в ответе `getStreamMembers`. */
export const memberUserId = (i: number): string =>
  `00000000-0000-4000-8000-0000000d${String(i).padStart(4, '0')}`;

/** Старт потоков мира: 01.10.2026 05:00 UTC. */
export const START = Date.UTC(2026, 9, 1, 5);

const T0 = Date.UTC(2026, 7, 26, 10);

/** Срок, до которого мир запирает запись после третьего неверного слова. */
export const LOCKED_UNTIL = T0 + 15 * 60 * 1000;

/** Поток мира: набор, права зрителя (никаких), модуль и ментор мира. */
export const streamOf = (
  n: number,
  extra: Partial<StreamWithRights> = {},
): StreamWithRights => ({
  uuid: streamId(n),
  polisId: streamPolisOf(streamId(n)),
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
  canArchive: false,
  canReinstate: false,
  canDecideRequests: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: true,
  acceptsEntry: true,
  createdAt: T0,
  updatedAt: T0,
  version: 1,
  ...extra,
  // Вход открыт в наборе и в ходе потока; тест задаёт `status` — признак следует за ним, как у домена.
  ...(extra.acceptsEntry === undefined
    ? {
        acceptsEntry:
          (extra.status ?? 'enrollment') === 'enrollment' ||
          extra.status === 'active',
      }
    : {}),
});

/** Профиль ментора в ответе `getUsersByIds`. */
const mentorProfileOf = (): UserView =>
  userOf({ uuid: MENTOR, name: MENTOR_NAME });

/** Профиль кандидата в ответе `getUsersByIds`. */
export const candidateProfile = (): UserView =>
  userOf({ uuid: CANDIDATE_USER, name: CANDIDATE_NAME });

const moduleView = (title: string): ModuleView => ({
  uuid: MODULE,
  title,
  description: 'Модуль потока',
  authorId: MENTOR,
  status: 'published',
  projects: [],
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});

/** Момент, на который мир ставит просьбу вернуться: 14.12.2026 05:00 UTC. */
export const RETURN_AT = Date.UTC(2026, 11, 14, 5);

/** Причина ухода по тому, кто его начал, — как пишет домен. */
const LEFT_CAUSES = {
  self: 'voluntary',
  mentor: 'by_mentor',
  platform: 'inactivity',
} as const;

const percentOf = (completed: number, total: number) => ({
  completed,
  total,
  percent: Math.round((completed / total) * 100),
});

/**
 * Полный блок расчётов `getStudentProgress` (выход сверяется со схемой): код
 * экранов читает только `module` «пройдено из».
 */
export const progressCalcOf = (completed: number, total: number) => {
  const module = percentOf(completed, total);
  return {
    module,
    projects: percentOf(1, 4),
    awaitsOutcome: false,
    standing: 'on_track' as const,
    card: {
      moduleProgress: module,
      medianTimeMinutes: null,
      stepTimeBands: [],
      hoursSinceLastActivity: 0,
      inactiveDays: 0,
      lagLevel: 'on_track' as const,
      idleFromStudy: false,
      sessions: { count: 0, closed: 0, unclosed: 0 },
    },
    pause: NO_PAUSE,
    tree: { projects: [] },
  };
};

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** Контекст рендера с субъектом `uuid`: экран читает `context.subject.uuid`. */
export const subjectContext = (uuid: string = VIEWER) => ({
  subject: { uuid, hasRole: () => false },
});

/** Запись студента потока (полный выход `getStudentInStream`): идёт по шагам, не прошёл. */
export const studentOf = (
  userId: string,
  streamId: string,
  extra: Partial<{ passed: boolean }> = {},
) => ({
  uuid: STUDENT_RECORD,
  streamId,
  userId,
  enrolledAt: T0,
  status: 'active' as const,
  currentStepId: '00000000-0000-4000-8000-0000000e0002',
  steps: [],
  createdAt: T0,
  updatedAt: T0,
  version: 1,
  session: {},
  outcome: { category: 'in_progress' as const, signs: [] },
  inProgress: true,
  enrolled: false,
  neverStarted: false,
  passed: false,
  ...extra,
});

/** Запись студента мира — одна на всех, её `uuid` ключ дерева прогресса. */
export const STUDENT_RECORD = '00000000-0000-4000-8000-0000000e0001';

/** Студент в уведомлениях о записи: запись, человек и его профиль (`candidateProfile`). */
export const CANDIDATE_RECORD = '00000000-0000-4000-8000-0000000e0003';
export const CANDIDATE_USER = '00000000-0000-4000-8000-0000000a0005';
export const CANDIDATE_NAME = 'Иван Студентов';

/** Статусы потока по переходам команд. */
type Moves = Pick<
  StreamWithRights,
  | 'status'
  | 'isEnrolling'
  | 'acceptsEntry'
  | 'canActivate'
  | 'canComplete'
  | 'canArchive'
  | 'canReinstate'
>;

/**
 * Мир потоков. Порядок `streams` — порядок ответа `listStreams` внутри
 * статуса. Модуль без названия в `moduleTitle` — отказ `getModule`; без
 * записи в `members` — потока без студентов; без `reviews` — отзывов нет.
 */
/** Статус записи человека в потоке мира. */
export type RecordStatus =
  | 'enrolled'
  | 'active'
  | 'abandoned'
  | 'advanced'
  | 'not_advanced'
  | 'unfinished'
  | 'requested'
  | 'declined';

/** Исходы завершённой записи: у них есть выбор «что дальше» и категория `completed`. */
const COMPLETED_STATUSES: readonly RecordStatus[] = [
  'advanced',
  'not_advanced',
  'unfinished',
];

/** Выбор «что дальше» завершённой записи. */
export type NextPreference = 'wants_next' | 'wants_repeat' | 'undecided';

/** Ответ `getEnrollmentAttempts`: остаток попыток и срок блокировки, если она идёт. */
export type AttemptsView = {
  readonly attemptsLeft: number;
  readonly lockedUntil?: number;
};

/** Запись зрителя в потоке: статус и, у завершённой, выбор «что дальше». */
export type WorldRecord = {
  readonly status: RecordStatus;
  readonly preference?: NextPreference;
  /** Завершённая запись без `completionDetails`: выбор «что дальше» не делался. */
  readonly unchosen?: true;
  /** Причина отказа у отклонённой заявки. */
  readonly declineReason?: string;
  /** Ушедшая запись: кто начал уход (`abandonDetails.who`); нет — сведений об уходе нет. */
  readonly leftBy?: LeftBy;
  /** Своя просьба вернуться в ответе `getStudentInStream`. */
  readonly returnRequest?: OwnReturn;
};

/** Кто начал уход ушедшей записи. */
export type LeftBy = 'self' | 'mentor' | 'platform';

/** Своя просьба вернуться: ждёт — дата подачи; прошлый отказ — дата и причина. */
export type OwnReturn = {
  readonly pendingAt?: number;
  readonly lastDecline?: { readonly at: number; readonly reason: string };
};

/** Ждущая заявка потока мира: запись-заявка, человек, момент подачи и имя (нет — профиля нет). */
export type RequestSeed = {
  readonly studentId: string;
  readonly userId: string;
  readonly requestedAt: number;
  readonly name?: string;
  /** Просьба ушедшего вернуться, а не заявка: день ухода и прошлый отказ. */
  readonly return?: {
    readonly leftAt: number;
    readonly lastDecline?: { readonly at: number; readonly reason: string };
  };
};

export class StreamsWorld {
  readonly streams = new Map<string, StreamWithRights>();
  readonly members = new Map<string, readonly MemberStatus[]>();
  /** Имена студентов по `userId` в профиле (`getUsersByIds`); нет — профиля нет. */
  readonly names = new Map<string, string>();
  /** Чтение профилей отказывает, если среди id есть такой. */
  readonly namesRefusedFor = new Set<string>();
  readonly reviews = new Map<string, number>();
  readonly active = new Map<string, string>();
  /** Кодовые слова потоков: поток без записи в карте слова не требует. */
  readonly keys = new Map<string, string>();
  /** Кто записывается: `enrollStudent` берёт субъекта из вызывающего, порт его не передаёт. */
  enrollee = VIEWER;
  /** Отказ записи вместо ответа мира: правила домена (допуск, шаги, ментор) тест не пересчитывает. */
  enrollRefusal: DomainError | undefined;
  /** Попытки слова зрителя по потокам (ответ `getEnrollmentAttempts`); нет записи — три попытки. */
  readonly attempts = new Map<string, AttemptsView>();
  moduleTitle: string | undefined = MODULE_TITLE;
  mentorKnown = true;
  /** Что держит завершение потока; по умолчанию — ничего. */
  private completionHolds: OutputOf<typeof GetCompletionHoldsUcDef> = {
    held: false,
  };
  /** Ники людей мира по `userId` (`getUsersByIds`); нет строки — ника нет. */
  nicks: Readonly<Record<string, string>> = {};
  /** Записи зрителя по потокам: `getStudentInStream` отдаёт их, `setNextPreference` правит выбор. */
  readonly records = new Map<string, WorldRecord>();
  /** Отказ выбора «что дальше» вместо ответа мира: правила домена тест не пересчитывает. */
  nextRefusal: DomainError | undefined;
  /** Ждущие заявки потоков в порядке ответа домена (давние первыми). */
  readonly requests = new Map<string, readonly RequestSeed[]>();
  /** Отказ решения по заявке вместо ответа мира: правила одобрения тест не пересчитывает. */
  decideRefusal: DomainError | undefined;
  /** Отказ возврата выбывшего вместо ответа мира: правила возврата тест не пересчитывает. */
  reinstateRefusal: DomainError | undefined;
  /** Отказ просьбы вернуться вместо ответа мира: правила просьбы тест не пересчитывает. */
  returnRefusal: DomainError | undefined;
  /** Часы кода экранов («сколько ждёт» просьба); нет — системные. */
  clock: (() => number) | undefined;
  /** Прогресс своей записи «пройдено из» (`getStudentProgress`); нет — чтение отказывает. */
  ownProgress:
    | {
        readonly completed: number;
        readonly total: number;
        readonly leftBy?: LeftBy;
      }
    | undefined;
  /** Ссылка школы в группу студентов — ответ `getGroupInvite`; нет — ответ пустой (у человека нет основания или школа ссылки не задала). */
  groupInvite: string | undefined;
  /** Ответ `getGroupStanding` — есть ли основание остаться в группе; нет — чтение отказывает. */
  groupStanding: boolean | undefined;
  /**
   * Место модуля мира в курсе для `getModulePlace`: `next` — следующий модуль,
   * `last` — модуль последний, `refused` — чтение отказывает, `unknown` — чтение
   * успешно, но места нет (`ok(undefined)`: модуль вне опубликованных курсов).
   * По умолчанию — последний.
   */
  modulePlace: 'next' | 'last' | 'refused' | 'unknown' = 'last';

  /** Поток: свойства — как в ответе `getStream`. */
  withStream(stream: StreamWithRights): this {
    this.streams.set(stream.uuid, stream);
    return this;
  }

  /** Студенты потока по статусам. */
  withMembers(id: string, statuses: readonly MemberStatus[]): this {
    this.members.set(id, statuses);
    return this;
  }

  /** Имена в профилях студентов потока: по порядку состава (`memberUserId`); `undefined` — профиля нет. */
  withMemberNames(names: readonly (string | undefined)[]): this {
    names.forEach((name, i) => {
      if (name !== undefined) this.names.set(memberUserId(i), name);
    });
    return this;
  }

  /** Число отзывов потока. */
  withReviews(id: string, count: number): this {
    this.reviews.set(id, count);
    return this;
  }

  /** Поток со словом: слово сверяет `enrollStudent` строго, `getStream` отдаёт признак. */
  withKeyedStream(
    n: number,
    key: string,
    extra: Partial<StreamWithRights> = {},
  ): this {
    this.keys.set(streamId(n), key);
    return this.withStream(
      streamOf(n, { requiresEnrollmentKey: true, ...extra }),
    );
  }

  /** Попытки слова потока `n`: сколько осталось и, если запись закрыта, до какого момента. */
  withAttempts(n: number, attempts: AttemptsView): this {
    this.attempts.set(streamId(n), attempts);
    return this;
  }

  /** Запись отказывает этой ошибкой при любом слове. */
  withEnrollRefusal(error: DomainError): this {
    this.enrollRefusal = error;
    return this;
  }

  /**
   * Запись зрителя в потоке с исходом `status`; у завершённой выбор — `preference`
   * (по умолчанию `undecided`, как оставляет завершение).
   */
  withRecord(
    id: string,
    status: RecordStatus,
    preference?: NextPreference,
  ): this {
    const completed = COMPLETED_STATUSES.includes(status);
    this.records.set(id, {
      status,
      ...(completed ? { preference: preference ?? 'undecided' } : {}),
    });
    return this;
  }

  /** Ушедшая запись зрителя в потоке `id`: кто начал уход и своя просьба вернуться. */
  withLeftRecord(id: string, leftBy?: LeftBy, returnRequest?: OwnReturn): this {
    this.records.set(id, {
      status: 'abandoned',
      ...(leftBy === undefined ? {} : { leftBy }),
      ...(returnRequest === undefined ? {} : { returnRequest }),
    });
    return this;
  }

  /**
   * Прогресс записи «пройдено `completed` из `total`» в ответе
   * `getStudentProgress`; `leftBy` — запись ушедшая, кто начал уход.
   */
  withOwnProgress(completed: number, total: number, leftBy?: LeftBy): this {
    this.ownProgress = {
      completed,
      total,
      ...(leftBy === undefined ? {} : { leftBy }),
    };
    return this;
  }

  /** Часы кода экранов стоят на моменте `at`. */
  withNow(at: number): this {
    this.clock = () => at;
    return this;
  }

  /** Просьба вернуться отказывает этой ошибкой (гонка: уже ждёт, поток не идёт, вернули). */
  withReturnRefusal(error: DomainError): this {
    this.returnRefusal = error;
    return this;
  }

  /** Отклонённая заявка зрителя в потоке `id` с причиной отказа. */
  withDeclinedRecord(id: string, reason: string): this {
    this.records.set(id, { status: 'declined', declineReason: reason });
    return this;
  }

  /** Ждущие заявки потока `id`: давние первыми, как отдаёт домен. */
  withRequests(id: string, seeds: readonly RequestSeed[]): this {
    this.requests.set(id, seeds);
    return this;
  }

  /** Решение по заявке отказывает этой ошибкой (правила одобрения, гонка решающих). */
  withDecideRefusal(error: DomainError): this {
    this.decideRefusal = error;
    return this;
  }

  /** Возврат выбывшего отказывает этой ошибкой (гонка решающих, поток завершён). */
  withReinstateRefusal(error: DomainError): this {
    this.reinstateRefusal = error;
    return this;
  }

  /** Завершённая запись зрителя, где выбор «что дальше» не делался (нет `completionDetails`). */
  withUnchosenRecord(
    id: string,
    status: 'advanced' | 'not_advanced' | 'unfinished',
  ): this {
    this.records.set(id, { status, unchosen: true });
    return this;
  }

  /** Модуль мира не последний в курсе: `getModulePlace` называет `NEXT_MODULE`. */
  withNextModule(): this {
    this.modulePlace = 'next';
    return this;
  }

  /** Место модуля не читается: `getModulePlace` отказывает сбоем ядра. */
  withoutModulePlace(): this {
    this.modulePlace = 'refused';
    return this;
  }

  /** Место модуля неизвестно: `getModulePlace` отвечает успешно, но пусто (`ok(undefined)`). */
  withUnknownModulePlace(): this {
    this.modulePlace = 'unknown';
    return this;
  }

  /** `getGroupStanding` отвечает признаком основания; без вызова — отказ чтения. */
  withGroupStanding(hasBasis: boolean): this {
    this.groupStanding = hasBasis;
    return this;
  }

  /** `getGroupInvite` отдаёт ссылку школы `url`; без вызова — пустой ответ. */
  withGroupInvite(url: string): this {
    this.groupInvite = url;
    return this;
  }

  /** Выбор «что дальше» отказывает этой ошибкой при любом значении. */
  withNextRefusal(error: DomainError): this {
    this.nextRefusal = error;
    return this;
  }

  /** Живая запись человека в потоке. */
  withActive(userId: string, id: string): this {
    this.active.set(userId, id);
    return this;
  }

  /** Что держит завершение: ответ `getCompletionHolds` как есть. */
  withCompletionHolds(holds: OutputOf<typeof GetCompletionHoldsUcDef>): this {
    this.completionHolds = holds;
    return this;
  }

  /** Модуль потока не читается: `getModule` отказывает. */
  withoutModule(): this {
    this.moduleTitle = undefined;
    return this;
  }

  /** Ник человека в Telegram — в его ответе `getUsersByIds`. */
  withNick(userId: string, nick: string): this {
    this.nicks = { ...this.nicks, [userId]: nick };
    return this;
  }

  /** Ник ментора. */
  withMentorNick(nick: string): this {
    return this.withNick(MENTOR, nick);
  }

  /** Ответ `getUsersByIds`: люди с никами из `withNick`. */
  found(users: readonly UserView[]) {
    return usersFound(
      ...users.map((user) => {
        const nick = this.nicks[user.uuid];
        return nick === undefined ? user : { ...user, nick };
      }),
    );
  }

  /** Профиль ментора мира. */
  mentorView(): UserView {
    return mentorProfileOf();
  }

  /** Профиль ментора не находится. */
  withoutMentor(): this {
    this.mentorKnown = false;
    return this;
  }

  /** Набор потоков с кодом и мир, отвечающий на чтения и команды. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(StreamsTestSet.codes(this.clock));
    this.answerReads(kit);
    this.answerEnrollment(kit);
    this.answerNextPreference(kit);
    this.answerRequests(kit);
    this.answerReturn(kit);
    kit.ucs.answer(ReinstateStudentUcDef, () =>
      this.reinstateRefusal === undefined
        ? ok({})
        : refuse(this.reinstateRefusal),
    );
    this.answerCommand(kit, ActivateStreamUcDef, () => ({
      status: 'active',
      isEnrolling: false,
      acceptsEntry: true,
      canActivate: false,
      canComplete: true,
      canArchive: false,
      canReinstate: true,
    }));
    this.answerCommand(kit, CompleteStreamUcDef, () => ({
      status: 'completed',
      isEnrolling: false,
      acceptsEntry: false,
      canActivate: false,
      canComplete: false,
      canArchive: true,
      canReinstate: false,
    }));
    this.answerCommand(kit, ArchiveStreamUcDef, () => ({
      status: 'archived',
      isEnrolling: false,
      acceptsEntry: false,
      canActivate: false,
      canComplete: false,
      canArchive: false,
      canReinstate: false,
    }));
    return kit;
  }

  private answerReads(kit: RuntimeKit): void {
    kit.ucs.answer(ListStreamsUcDef, (call) => {
      const status = (call.input as { status?: string }).status;
      return ok(
        [...this.streams.values()].filter(
          (stream) => status === undefined || stream.status === status,
        ),
      );
    });
    kit.ucs.answer(GetStreamUcDef, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const stream = this.streams.get(id);
      return stream === undefined
        ? refuse(StreamErrors.NOT_FOUND.make({ streamId: id }))
        : ok(stream);
    });
    kit.ucs.answer(GetCompletionHoldsUcDef, () => ok(this.completionHolds));
    kit.ucs.answer(GetStreamMembersUcDef, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const statuses = this.members.get(id) ?? [];
      const stream = this.streams.get(id);
      return ok(
        streamMembersOf({
          ...(stream && {
            ...{ polisId: stream.polisId, title: stream.title },
            startDate: stream.startDate,
          }),
          mentorId: MENTOR,
          students: statuses.map((status, i) => ({
            studentId: `00000000-0000-4000-8000-0000000c${String(i).padStart(4, '0')}`,
            userId: memberUserId(i),
            status,
            neverStarted: false,
            inProgress: status === 'enrolled' || status === 'active',
          })),
        }),
      );
    });
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      if (ids.some((id) => this.namesRefusedFor.has(id))) {
        return refuse(CoreErrors.SERVER_INTERNAL.make());
      }
      const mentor =
        this.mentorKnown && ids.includes(MENTOR) ? [this.mentorView()] : [];
      return this.found([
        ...this.requestProfiles(ids),
        ...this.memberProfiles(ids),
        ...mentor,
      ]);
    });
    kit.ucs.answer(GetModuleUcDef, (call) => {
      const id = (call.input as { moduleId: string }).moduleId;
      return this.moduleTitle === undefined
        ? refuse(ModuleErrors.NOT_FOUND.make({ moduleId: id }))
        : ok(moduleView(this.moduleTitle));
    });
    kit.ucs.answer(GetModulePlaceUcDef, () => {
      // У UC своих ошибок нет (модуль вне курсов — пусто): отказ — сбой ядра.
      if (this.modulePlace === 'refused') {
        return refuse(CoreErrors.SERVER_INTERNAL.make());
      }
      if (this.modulePlace === 'unknown') return ok(undefined);
      return ok({
        courseId: '00000000-0000-4000-8000-0000000a0001',
        isFirst: true,
        isLast: this.modulePlace === 'last',
        ...(this.modulePlace === 'next' ? { nextModuleId: NEXT_MODULE } : {}),
      });
    });
    kit.ucs.answer(ListScopeFactsUcDef, (call) => {
      const id = (call.input as { scopeId: string }).scopeId;
      const reviewsCount = this.reviews.get(id) ?? 0;
      return ok({ hasReviews: reviewsCount > 0, reviewsCount });
    });
    kit.ucs.answer(GetGroupStandingUcDef, () =>
      this.groupStanding === undefined
        ? refuse(CoreErrors.SERVER_INTERNAL.make())
        : ok({ hasBasis: this.groupStanding }),
    );
    kit.ucs.answer(GetGroupInviteUcDef, () =>
      ok(this.groupInvite === undefined ? {} : { inviteUrl: this.groupInvite }),
    );
  }

  /**
   * Запись: слово строго `===`; неверное — исход `wrong_key` с остатком (третье
   * запирает запись), в блокировке — отказ; успех — живая запись и сброс счёта.
   * Уход — снимает живую запись потока.
   */
  private answerEnrollment(kit: RuntimeKit): void {
    kit.ucs.answer(EnrollStudentUcDef, (call) => {
      const input = call.input as { streamId: string; enrollmentKey?: string };
      if (this.enrollRefusal !== undefined) return refuse(this.enrollRefusal);
      if (!this.streams.has(input.streamId)) {
        return refuse(
          StreamErrors.NOT_FOUND.make({ streamId: input.streamId }),
        );
      }
      const key = this.keys.get(input.streamId);
      if (key !== undefined) {
        const state = this.attemptsOf(input.streamId);
        if (state.lockedUntil !== undefined) {
          return refuse(
            StudentErrors.TOO_MANY_ATTEMPTS.make({
              lockedUntil: state.lockedUntil,
            }),
          );
        }
        if (key !== input.enrollmentKey) {
          const attemptsLeft = state.attemptsLeft - 1;
          const next: AttemptsView =
            attemptsLeft === 0
              ? { attemptsLeft, lockedUntil: LOCKED_UNTIL }
              : { attemptsLeft };
          this.attempts.set(input.streamId, next);
          return ok({ outcome: 'wrong_key' as const, ...next });
        }
      }
      this.attempts.delete(input.streamId);
      const stream = this.streams.get(input.streamId);
      if (stream !== undefined && !stream.isEnrolling && stream.acceptsEntry) {
        this.records.set(input.streamId, { status: 'requested' });
        return ok({ outcome: 'requested' as const, studentId: STUDENT_RECORD });
      }
      this.active.set(this.enrollee, input.streamId);
      this.records.set(input.streamId, { status: 'enrolled' });
      return ok({ outcome: 'enrolled' as const, studentId: STUDENT_RECORD });
    });
    kit.ucs.answer(DropStudentUcDef, (call) => {
      const input = call.input as { streamId: string; studentId: string };
      const live = [...this.active].find(([, id]) => id === input.streamId);
      if (live === undefined || input.studentId !== STUDENT_RECORD) {
        return refuse(StudentErrors.NOT_FOUND.make());
      }
      this.active.delete(live[0]);
      return ok({});
    });
  }

  /** Команда по `streamId` меняет поток и отвечает пустым успехом. */
  private answerCommand(
    kit: RuntimeKit,
    uc: AnyUseCaseDef,
    move: () => Moves,
  ): void {
    kit.ucs.answer(uc, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const stream = this.streams.get(id);
      if (stream === undefined) {
        return refuse(StreamErrors.NOT_FOUND.make({ streamId: id }));
      }
      const moved = move();
      this.streams.set(id, {
        ...stream,
        ...moved,
        canComplete: stream.canManage && moved.canComplete,
        canArchive: stream.canManage && moved.canArchive,
        canReinstate: stream.canDecideRequests && moved.canReinstate,
      });
      return ok({});
    });
  }

  /**
   * Своя запись в потоке: запись зрителя из `withRecord`, иначе живая из
   * `withActive`, иначе пусто. Выбор «что дальше» — только запись значения:
   * правила (кто и что может выбрать) тест не пересчитывает.
   */
  private answerNextPreference(kit: RuntimeKit): void {
    kit.ucs.answer(GetStudentInStreamUcDef, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const record = this.records.get(id);
      if (record !== undefined)
        return ok({
          student: this.recordView(id, record),
          ...(record.returnRequest === undefined
            ? {}
            : { returnRequest: record.returnRequest }),
        });
      return this.active.get(this.enrollee) === id
        ? ok({ student: this.student(this.enrollee, id) })
        : ok({});
    });
    kit.ucs.answer(SetNextPreferenceUcDef, (call) => {
      const input = call.input as {
        streamId: string;
        preference: NextPreference;
      };
      if (this.nextRefusal !== undefined) return refuse(this.nextRefusal);
      const record = this.records.get(input.streamId);
      if (record === undefined) return refuse(StudentErrors.NOT_FOUND.make());
      this.records.set(input.streamId, {
        ...record,
        preference: input.preference,
      });
      return ok({ changed: record.preference !== input.preference });
    });
  }

  /** Запись зрителя как студент в ответе чтения: исход и выбор — из записи мира. */
  private recordView(id: string, record: WorldRecord) {
    const completed = COMPLETED_STATUSES.includes(record.status);
    const live = record.status === 'enrolled' || record.status === 'active';
    const category = completed
      ? ('completed' as const)
      : live
        ? ('in_progress' as const)
        : record.status === 'requested' || record.status === 'declined'
          ? record.status
          : ('abandoned' as const);
    return {
      ...this.student(this.enrollee, id),
      status: record.status,
      ...(record.declineReason === undefined
        ? {}
        : { declineReason: record.declineReason }),
      ...(record.leftBy === undefined
        ? {}
        : {
            abandonDetails: {
              who: record.leftBy,
              cause: LEFT_CAUSES[record.leftBy],
            },
          }),
      ...(completed && record.unchosen !== true
        ? {
            completionDetails: {
              nextPreference: record.preference ?? ('undecided' as const),
            },
          }
        : {}),
      outcome: { category, signs: [] },
      inProgress: live,
      enrolled: record.status === 'enrolled',
      passed: record.status === 'advanced',
    };
  }

  /**
   * Заявки: чтение — только ментору потока (`canDecideRequests`), иначе `ACCESS_DENIED`;
   * решение убирает заявку из списка, решённой или чужой нет — `REQUEST_NOT_PENDING`
   * (отказ просьбы — `RETURN_NOT_PENDING`).
   */
  private answerRequests(kit: RuntimeKit): void {
    kit.ucs.answer(ListEnrollmentRequestsUcDef, (call) => {
      const id = (call.input as { streamId: string }).streamId;
      const stream = this.streams.get(id);
      if (stream === undefined) {
        return refuse(StreamErrors.NOT_FOUND.make({ streamId: id }));
      }
      if (!stream.canDecideRequests) {
        return refuse(
          CoreErrors.ACCESS_DENIED.make({
            rule: 'canDecideRequests',
            denyMessage: 'Заявки видит ментор потока',
          }),
        );
      }
      return ok({
        requests: (this.requests.get(id) ?? []).map(
          ({ studentId, userId, requestedAt, return: back }) => ({
            studentId,
            userId,
            requestedAt,
            ...(back === undefined ? {} : { return: back }),
          }),
        ),
      });
    });
    const decide =
      (gone: () => DomainError) => (call: { readonly input: unknown }) => {
        if (this.decideRefusal !== undefined) return refuse(this.decideRefusal);
        const input = call.input as { streamId: string; studentId: string };
        const waiting = this.requests.get(input.streamId) ?? [];
        if (!waiting.some((seed) => seed.studentId === input.studentId)) {
          return refuse(gone());
        }
        this.requests.set(
          input.streamId,
          waiting.filter((seed) => seed.studentId !== input.studentId),
        );
        return ok({});
      };
    const notPending = () => StudentErrors.REQUEST_NOT_PENDING.make();
    kit.ucs.answer(ApproveEnrollmentRequestUcDef, decide(notPending));
    kit.ucs.answer(DeclineEnrollmentRequestUcDef, decide(notPending));
    kit.ucs.answer(
      DeclineReturnRequestUcDef,
      decide(() => StudentErrors.RETURN_NOT_PENDING.make()),
    );
  }

  /**
   * Просьба вернуться: своя запись потока становится ждущей (`RETURN_AT`),
   * прошлый отказ сохраняется; записи нет — `NOT_FOUND`. Прогресс своей записи
   * — из `withOwnProgress`, без него чтение отказывает `NOT_FOUND`.
   */
  private answerReturn(kit: RuntimeKit): void {
    kit.ucs.answer(RequestReturnUcDef, (call) => {
      if (this.returnRefusal !== undefined) return refuse(this.returnRefusal);
      const input = call.input as { streamId: string; studentId: string };
      const record = this.records.get(input.streamId);
      if (record === undefined || input.studentId !== STUDENT_RECORD) {
        return refuse(StudentErrors.NOT_FOUND.make());
      }
      this.records.set(input.streamId, {
        ...record,
        returnRequest: { ...record.returnRequest, pendingAt: RETURN_AT },
      });
      return ok({});
    });
    kit.ucs.answer(GetStudentProgressUcDef, () => {
      if (this.ownProgress === undefined) {
        return refuse(StudentErrors.NOT_FOUND.make());
      }
      const { leftBy } = this.ownProgress;
      return ok({
        student: {
          ...studentOf(this.enrollee, streamId(1)),
          ...(leftBy === undefined
            ? {}
            : {
                status: 'abandoned' as const,
                abandonDetails: { who: leftBy, cause: LEFT_CAUSES[leftBy] },
                outcome: { category: 'abandoned' as const, signs: [] },
                inProgress: false,
              }),
        },
        progress: progressCalcOf(
          this.ownProgress.completed,
          this.ownProgress.total,
        ),
      });
    });
  }

  /** Профили студентов с именами из `withMemberNames`, которых спросили. */
  memberProfiles(ids: readonly string[]): UserView[] {
    return ids.flatMap((id) => {
      const name = this.names.get(id);
      return name === undefined ? [] : [userOf({ uuid: id, name })];
    });
  }

  /** Профили подавших заявки: только у тех, чьё имя задано. */
  requestProfiles(ids: readonly string[]): UserView[] {
    return [...this.requests.values()].flatMap((seeds) =>
      seeds.flatMap((seed) =>
        seed.name !== undefined && ids.includes(seed.userId)
          ? [userOf({ uuid: seed.userId, name: seed.name })]
          : [],
      ),
    );
  }

  /** Попытки слова потока мира: нет записи — три попытки, блокировки нет. */
  protected attemptsOf(id: string): AttemptsView {
    return this.attempts.get(id) ?? { attemptsLeft: 3 };
  }

  private student(userId: string, id: string) {
    return studentOf(userId, id);
  }
}
