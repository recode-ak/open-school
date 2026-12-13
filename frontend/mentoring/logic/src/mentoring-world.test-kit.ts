import {
  GetMyCampaignsUcDef,
  type MyCampaignCard,
} from '@o-scl/domain/peer-review/contract';
import {
  CompleteStudentUcDef,
  GetStreamUcDef,
  GetStudentHistoryUcDef,
  GetStudentProgressUcDef,
  ListStreamsUcDef,
  MarkAbandonedUcDef,
  type ModuleOutcome,
  type StepHistoryEntry,
  StreamErrors,
  type StreamWithRights,
  StudentErrors,
  type StudentStatus,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import { type DomainError, ErrorDef, err, ok } from 'dmg-core';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { MentoringTestSet } from './mentoring-test-set.test-kit';

// Мир тестов кода экранов менторинга: что отвечают чтения потоков и записи
// студента, история шагов и две команды — итог и снятие. Права приходят из
// ответа `getStream` как есть (`canManage`) — тест их не вычисляет, а политику
// команд мир не повторяет: команда проходит, пока тест не задал отказ.
// `listStreams` отбирает по `status` и `mentorId` входа, как домен, поэтому
// код, который забыл ментора, увидит чужие потоки. Команды двигают запись:
// итог ставит статус, снятие — `abandoned`. Отказы, которые меняют запись
// (`NOT_COMPLETABLE`, `NOT_STUDYING`, `NOT_FOUND`), меняют её и в мире — так
// перечитанный экран видит новое положение. Имена и тексты вымышленные.

/** Ментор потоков мира и его ближайшие соседи по ролям. */
export const MENTOR = '00000000-0000-4000-8000-0000000a0002';
export const ADMIN = '00000000-0000-4000-8000-0000000a0006';
export const OTHER_MENTOR = '00000000-0000-4000-8000-0000000a0007';
export const ORGANIZER = '00000000-0000-4000-8000-0000000a0008';
export const GUEST = '00000000-0000-4000-8000-0000000a0001';

/** Студент мира: пользователь и его запись в потоке 1. */
export const STUDENT_USER = '00000000-0000-4000-8000-0000000a0003';
export const STUDENT_NAME = 'Алия Студентова';
export const STUDENT_RECORD = '00000000-0000-4000-8000-0000000e0001';

/** Модуль потоков мира. */
const MODULE = '00000000-0000-4000-8000-0000000a0101';

const T0 = Date.UTC(2026, 7, 26, 10);

/** Запись профиля человека мира: так её отдаёт `getUsersByIds`. */
export const profileOf = (uuid: string, name: string): UserView => ({
  uuid,
  name,
  telegramId: 4_000_000_200,
  roles: ['GUEST'],
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});

/** Идентификатор потока по номеру. */
export const streamId = (n: number): string =>
  `00000000-0000-4000-8000-0000000b${String(n).padStart(4, '0')}`;

/** Поток мира: набор, права зрителя (никаких), ментор и модуль мира. */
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
  startDate: Date.UTC(2026, 9, 1, 5),
  status: 'enrollment',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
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

/** Поток ментора с правами управления: так `getStream` отвечает тому, кто вправе. */
export const managedStream = (
  n: number,
  extra: Partial<StreamWithRights> = {},
): StreamWithRights => streamOf(n, { canManage: true, ...extra });

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** Роли школы субъекта: что отвечают `isSchoolMentor()`, `isSchoolOrganizer()` и `isAdmin()`. */
export type SubjectRoles = {
  readonly mentor?: boolean;
  readonly organizer?: boolean;
  readonly admin?: boolean;
};

/** Ментор школы: роли по умолчанию у субъекта «Моих потоков». */
export const SCHOOL_MENTOR: SubjectRoles = { mentor: true };

/**
 * Контекст рендера с субъектом `uuid` и его ролями школы (по умолчанию —
 * ментор школы): экран читает `context.subject.uuid` и права `StreamPolicy`.
 */
export const subjectContext = (
  uuid: string = MENTOR,
  roles: SubjectRoles = SCHOOL_MENTOR,
) => ({
  subject: {
    uuid,
    hasRole: () => false,
    isSchoolMentor: () => roles.mentor === true,
    isSchoolOrganizer: () => roles.organizer === true,
    isAdmin: () => roles.admin === true,
  },
});

/** Запись студента мира: статус домена; запись всегда в потоке `n` (по умолчанию первом). */
export type StudentSeed = {
  readonly status: StudentStatus;
  readonly n?: number;
  /** Идентификатор записи; по умолчанию `STUDENT_RECORD`. */
  readonly uuid?: string;
};

/** Признаки исхода завершённой записи, как их отдаёт домен. */
const SIGN_OF_STATUS: Partial<
  Record<StudentStatus, readonly ('passed' | 'not_mastered' | 'unfinished')[]>
> = {
  advanced: ['passed'],
  not_advanced: ['not_mastered'],
  unfinished: ['unfinished'],
};

const LIVE: readonly StudentStatus[] = ['enrolled', 'active'];

/** Запись студента как её отдаёт домен: статус, исход и ответы вопросов агрегата. */
const studentView = (seed: StudentSeed) => {
  const status = seed.status;
  const live = LIVE.includes(status);
  return {
    uuid: seed.uuid ?? STUDENT_RECORD,
    streamId: streamId(seed.n ?? 1),
    userId: STUDENT_USER,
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
      signs: SIGN_OF_STATUS[status] ?? [],
    },
    inProgress: live,
    enrolled: status === 'enrolled',
    neverStarted: false,
    passed: status === 'advanced',
    session: {},
  };
};

/** Идентификатор шага истории по номеру. */
export const historyStepId = (n: number): string =>
  `00000000-0000-4000-8000-000000f3${String(n).padStart(4, '0')}`;

/** Момент выдачи шага истории по номеру: час за часом от 01.12.2026 08:00 UTC. */
export const issuedAtOf = (n: number): number =>
  Date.UTC(2026, 11, 1, 8) + n * 60 * 60 * 1000;

/** Мир менторинга: потоки, записи студентов, история шагов, профили. */
export class MentoringWorld {
  readonly streams = new Map<string, StreamWithRights>();
  readonly students = new Map<string, StudentSeed>();
  readonly histories = new Map<string, readonly StepHistoryEntry[]>();
  private readonly people = new Map<string, string>();
  private completeRefusal: DomainError | undefined;
  private abandonRefusal: DomainError | undefined;
  private campaigns: readonly MyCampaignCard[] = [];

  /** Поток: свойства — как в ответе `getStream` и `listStreams`. */
  withStream(stream: StreamWithRights): this {
    this.streams.set(stream.uuid, stream);
    return this;
  }

  /** `count` потоков набора с номерами `1…count` ментора `mentorId`. */
  withStreams(count: number, mentorId: string = MENTOR): this {
    for (let n = 1; n <= count; n += 1) {
      this.withStream(streamOf(n, { mentorId }));
    }
    return this;
  }

  /** Запись студента; `getStudentProgress` и команды находят её по `uuid`. */
  withStudent(seed: StudentSeed): this {
    this.students.set(seed.uuid ?? STUDENT_RECORD, seed);
    return this;
  }

  /** Запись студента пропала: перечитанный экран получает `NOT_FOUND`. */
  withoutStudent(uuid: string = STUDENT_RECORD): this {
    this.students.delete(uuid);
    return this;
  }

  /** История шагов записи в порядке ответа домена (по возрастанию выдачи). */
  withHistory(
    entries: readonly StepHistoryEntry[],
    uuid: string = STUDENT_RECORD,
  ): this {
    this.histories.set(uuid, entries);
    return this;
  }

  /** Профиль человека для `getUsersByIds`; без него пакет его не находит. */
  withPerson(userId: string, name: string): this {
    this.people.set(userId, name);
    return this;
  }

  /** `completeStudent` отказывает этой ошибкой; запись меняется, если отказ о ней. */
  withCompleteRefusal(error: DomainError): this {
    this.completeRefusal = error;
    return this;
  }

  /** `markAbandoned` отказывает этой ошибкой; запись меняется, если отказ о ней. */
  withAbandonRefusal(error: DomainError): this {
    this.abandonRefusal = error;
    return this;
  }

  /** Живые кампании отзывов субъекта: так отвечает `getMyCampaigns` (по умолчанию — окон нет). */
  withCampaigns(...cards: readonly MyCampaignCard[]): this {
    this.campaigns = cards;
    return this;
  }

  /** Набор менторинга с кодом и мир, отвечающий на чтения и команды. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(MentoringTestSet.codes());
    this.answerStreams(kit);
    this.answerStudents(kit);
    this.answerCommands(kit);
    this.answerUsers(kit);
    this.answerCampaigns(kit);
    return kit;
  }

  private answerCampaigns(kit: RuntimeKit): void {
    kit.ucs.answer(GetMyCampaignsUcDef, () => ok(this.campaigns));
  }

  private answerStreams(kit: RuntimeKit): void {
    kit.ucs.answer(ListStreamsUcDef, (call) => {
      const input = call.input as { status?: string; mentorId?: string };
      return ok(
        [...this.streams.values()].filter(
          (stream) =>
            (input.status === undefined || stream.status === input.status) &&
            (input.mentorId === undefined ||
              stream.mentorId === input.mentorId),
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
  }

  private answerStudents(kit: RuntimeKit): void {
    kit.ucs.answer(GetStudentProgressUcDef, (call) => {
      const id = (call.input as { studentId: string }).studentId;
      const seed = this.students.get(id);
      return seed === undefined
        ? refuse(StudentErrors.NOT_FOUND.make())
        : ok({ student: studentView(seed) });
    });
    // Как домен: запись другого потока — `NOT_FOUND`, а не её история.
    kit.ucs.answer(GetStudentHistoryUcDef, (call) => {
      const input = call.input as { streamId: string; studentId: string };
      const seed = this.students.get(input.studentId);
      if (seed === undefined || streamId(seed.n ?? 1) !== input.streamId) {
        return refuse(StudentErrors.NOT_FOUND.make());
      }
      return ok(this.histories.get(input.studentId) ?? []);
    });
  }

  private answerCommands(kit: RuntimeKit): void {
    kit.ucs.answer(CompleteStudentUcDef, (call) => {
      const input = call.input as { studentId: string; outcome: ModuleOutcome };
      const seed = this.students.get(input.studentId);
      if (this.completeRefusal !== undefined) {
        this.settleRefusal(this.completeRefusal, input.studentId, seed);
        return refuse(this.completeRefusal);
      }
      if (seed === undefined) return refuse(StudentErrors.NOT_FOUND.make());
      this.students.set(input.studentId, { ...seed, status: input.outcome });
      return ok({});
    });
    kit.ucs.answer(MarkAbandonedUcDef, (call) => {
      const input = call.input as { studentId: string };
      const seed = this.students.get(input.studentId);
      if (this.abandonRefusal !== undefined) {
        this.settleRefusal(this.abandonRefusal, input.studentId, seed);
        return refuse(this.abandonRefusal);
      }
      if (seed === undefined) return refuse(StudentErrors.NOT_FOUND.make());
      this.students.set(input.studentId, { ...seed, status: 'abandoned' });
      return ok({});
    });
  }

  /** Отказ о записи правит и мир: студент перестал учиться или пропал. */
  private settleRefusal(
    error: DomainError,
    id: string,
    seed: StudentSeed | undefined,
  ): void {
    if (error.code === StudentErrors.NOT_FOUND.code) {
      this.students.delete(id);
    } else if (
      seed !== undefined &&
      (error.code === StudentErrors.NOT_COMPLETABLE.code ||
        error.code === StudentErrors.NOT_STUDYING.code)
    ) {
      this.students.set(id, { ...seed, status: 'abandoned' });
    }
  }

  /** `getUsersByIds`: профили известных людей по порядку входа, прочие пропущены. */
  private answerUsers(kit: RuntimeKit): void {
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return ok(
        ids.flatMap((id) => {
          const name = this.people.get(id);
          return name === undefined ? [] : [profileOf(id, name)];
        }),
      );
    });
  }
}
