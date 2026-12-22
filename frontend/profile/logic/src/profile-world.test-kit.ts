import { expect } from 'bun:test';
import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  GetReviewOccasionsUcDef,
  ListReviewsAboutUcDef,
  type ReviewSnapshot,
} from '@o-scl/domain/peer-review/contract';
import {
  GetCourseUsageUcDef,
  GetStreamUcDef,
  GetUserMentoringUcDef,
  GetUserStudyUcDef,
  ListStreamsUcDef,
  StreamErrors,
  type StreamProgressSummary,
  type StreamWithRights,
  type UserMentoringRow,
  type UserMentoringSummary,
  type UserStudyRow,
  type UserStudySummary,
} from '@o-scl/domain/stream/contract';
import {
  GetMyAccountUcDef,
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
  GetUserUcDef,
  RenameUserUcDef,
  SetTimeZoneUcDef,
  type UserView,
} from '@o-scl/domain/user/contract';
import type { ProfileScreenDef } from '@o-scl/ui';
import { type DomainError, ErrorDef, err, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { ProfileTestSet } from './profile-test-set.test-kit';

// Мир тестов кода профиля: что отвечают чтения и команды человека. Карточка
// и настройки читают одну запись человека (`getUser` — публичный вид, `getMyAccount` —
// своя запись) и не пересчитывают её;
// сводка учёбы и списки «веду потоки» и «писал курсы» мир отдаёт как есть: что из них показать, решает код экрана.
// Ник — не в записи, а отдельным чтением (`getTelegramNicks`): мир хранит ники
// отдельно (`withNick`). Кто смотрит, определяет субъект контекста. В записи
// человека есть `telegramId` и роли: на экран они попадать не должны. Имена
// вымышленные.

/** Данные карточки профиля — как их описывает Def экрана. */
export type ProfileData = DataOf<typeof ProfileScreenDef>;

/** Человек, чья карточка открыта, и читатель-чужой. */
export const OWNER = '00000000-0000-4000-8000-0000000c0001';
export const VIEWER = '00000000-0000-4000-8000-0000000c0002';

/** День регистрации человека мира: 01.06.2026 10:00 UTC. */
export const CREATED_AT = Date.UTC(2026, 5, 1, 10);

/** Запись человека мира: пригодное имя, Telegram-идентификатор и роли; ник — отдельно, `withNick`. */
export const personOf = (extra: Partial<UserView> = {}): UserView => ({
  uuid: OWNER,
  name: 'Марина Иванова',
  telegramId: 424_242,
  roles: ['GUEST'],
  nameSource: 'given',
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  version: 0,
  ...extra,
});

/** Участие в потоке номер `n`: запись и поток. */
export const studyRow = (
  n: number,
  extra: Partial<UserStudyRow> = {},
): UserStudyRow => ({
  studentId: `00000000-0000-4000-8000-0000000d${String(n).padStart(4, '0')}`,
  streamId: `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`,
  ...extra,
});

/** Контекст рендера с субъектом: ему экран читает только `uuid`. */
export const subjectContext = (uuid: string) => ({ subject: { uuid } });

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** Ожидаемый исход «перешёл на экран `screen` с этими параметрами». */
export const movedTo = (screen: string, params: Record<string, unknown>) => ({
  kind: 'moved' as const,
  address: { screen: expect.stringMatching(new RegExp(`/${screen}$`)), params },
});

/** Старт потоков мира: 01.08.2026 04:00 UTC. */
export const STREAM_START = Date.UTC(2026, 7, 1, 4);

/** Ментор потока повода в мире отзывов. */
export const MENTOR = '00000000-0000-4000-8000-0000000c0003';

/** Автор отзывов мира по умолчанию. */
export const AUTHOR = '00000000-0000-4000-8000-0000000c0004';

/** Итог студента — открытие кампании: 20.09.2026 10:00 UTC; отзывы пишутся в следующие дни. */
export const SETTLED_AT = Date.UTC(2026, 8, 20, 10);

const DAY = 86_400_000;

/** Имена людей мира отзывов: читаются одним `getUsersByIds`. */
export const WORLD_NAMES: Readonly<Record<string, string>> = {
  [OWNER]: 'Марина Иванова',
  [VIEWER]: 'Аскар Нурланов',
  [AUTHOR]: 'Иван Студент',
  [MENTOR]: 'Алексей Ментор',
};

const idOf = (prefix: string, n: number) =>
  `00000000-0000-4000-8000-${prefix}${String(n).padStart(4, '0')}`;

/** Поток отзыва номер `n` в мире. */
export const streamIdOf = (n: number) => idOf('0000000f', n);

/** Кампания отзыва номер `n` в мире. */
export const campaignIdOf = (n: number) => idOf('0000000b', n);

/** Отзыв номер `n`: студент о менторе, автор прошёл поток; создан через `n` дней после итога. */
export const reviewOf = (
  n: number,
  extra: Partial<ReviewSnapshot> = {},
): ReviewSnapshot => ({
  reviewId: idOf('0000000a', n),
  scopeId: streamIdOf(n),
  campaignId: campaignIdOf(n),
  authorId: AUTHOR,
  direction: 'student_mentor',
  authorOutcome: 'completed_passed',
  text: `Отзыв номер ${n}`,
  createdAt: SETTLED_AT + n * DAY,
  ...extra,
});

/** Разбивка потока (`StreamProgressSummary`): нули, поверх — `extra`. */
export const breakdownOf = (
  extra: Partial<StreamProgressSummary> = {},
): StreamProgressSummary => ({
  total: 0,
  studying: 0,
  left: 0,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 0,
  paused: 0,
  ...extra,
});

/** Поток номер `n` менторской сводки: завершён, трое прошли модуль. */
export const mentoringRow = (
  n: number,
  extra: Partial<UserMentoringRow> = {},
): UserMentoringRow => ({
  streamId: streamIdOf(n),
  title: `Поток ${n}`,
  status: 'completed',
  startDate: STREAM_START,
  breakdown: breakdownOf({ total: 3, passed: 3 }),
  ...extra,
});

/** Сумма разбивок потоков — как итоги `getUserMentoring`. */
const summaryOf = (rows: readonly UserMentoringRow[]): UserMentoringSummary => {
  const sum = breakdownOf();
  for (const { breakdown } of rows) {
    for (const key of Object.keys(sum) as (keyof StreamProgressSummary)[]) {
      sum[key] += breakdown[key];
    }
  }
  return { breakdown: sum };
};

/** Использование курса, как его отдаёт `getCourseUsage`. */
export type CourseUsage = {
  readonly steps: number;
  readonly streams: number;
  readonly schools: number;
  readonly mentors: number;
};

/** Использование курса без потоков — ответ мира, пока тест не задал своё. */
export const NO_USAGE: CourseUsage = {
  steps: 0,
  streams: 0,
  schools: 0,
  mentors: 0,
};

const titlesOf = (count: number, noun: string) =>
  Array.from({ length: count }, (_, n) => `${noun} ${n + 1}`);

/** Модуль программы курса номер `n`. */
export const moduleIdOf = (n: number) => idOf('00000014', n);

/** Курс автора номер `n` (с нуля): так его отдаёт `listCourses`. */
export const courseIdOf = (n: number) => idOf('00000010', n);

/** Поток мира номер `n` (с нуля) для `listStreams`: набор, права зрителя — никаких. */
const streamViewOf = (n: number, extra: Partial<StreamWithRights> = {}) => {
  const id = idOf('00000011', n);
  return {
    uuid: id,
    schoolId: idOf('00000012', 1),
    mentorId: MENTOR,
    moduleId: idOf('00000013', 1),
    title: `Поток ${n + 1}`,
    description: `Описание потока ${n + 1}`,
    startDate: STREAM_START,
    status: 'enrollment' as const,
    contentSnapshot: [],
    requiresEnrollmentKey: false,
    idleTermDays: 30,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    version: 1,
    ...extra,
  };
};

const anyOf = (count: number) =>
  Array.from({ length: count }, (_, n) => streamViewOf(n));

/** Мир профиля: запись человека, его участия, отзывы и то, что он ведёт или написал. */
export class ProfileWorld {
  private person = personOf();
  /** Ники людей мира по uuid; нет строки — ника нет. */
  private nicks: Readonly<Record<string, string>> = { [OWNER]: 'marina_u7' };
  private study: readonly UserStudyRow[] = [];
  private studySummary: UserStudySummary | undefined;
  private mentored = 0;
  private courses: readonly string[] = [];
  private programs: Readonly<Record<number, readonly string[]>> = {};
  private usages: Readonly<Record<number, CourseUsage>> = {};
  private mentoring: readonly UserMentoringRow[] = [];
  private mentoringSummary: UserMentoringSummary | undefined;
  private about: readonly ReviewSnapshot[] = [];
  private stream:
    | { title: string; startDate: number; canManage?: boolean }
    | undefined = {
    title: 'JS Core — Поток 1',
    startDate: STREAM_START,
  };

  /** Запись человека: поля поверх `personOf()`. */
  withPerson(extra: Partial<UserView>): this {
    this.person = personOf(extra);
    return this;
  }

  /** Ник человека в Telegram; `undefined` — ника нет. По умолчанию — `marina_u7`. */
  withNick(nick: string | undefined): this {
    this.nicks = nick === undefined ? {} : { [OWNER]: nick };
    return this;
  }

  /** Участия человека в потоках — в порядке, как их отдаёт домен — и итоги учёбы. */
  withStudy(rows: readonly UserStudyRow[], summary?: UserStudySummary): this {
    this.study = rows;
    this.studySummary = summary;
    return this;
  }

  /** Потоки, где человек ментор, и итоги менторства — как их отдаёт домен; итоги по умолчанию — сумма разбивок (потоков нет — итогов нет). */
  withMentoring(
    rows: readonly UserMentoringRow[],
    summary?: UserMentoringSummary,
  ): this {
    this.mentoring = rows;
    this.mentoringSummary =
      summary ?? (rows.length === 0 ? undefined : summaryOf(rows));
    return this;
  }

  /** Отзывы о человеке (`listReviewsAbout`) — новые сверху. */
  withReviewsAbout(reviews: readonly ReviewSnapshot[]): this {
    this.about = reviews;
    return this;
  }

  /** Поток мира: название и старт, `canManage` — читатель управляет потоком (нет — не управляет); `undefined` — потока нет (`STREAM_NOT_FOUND`). */
  withStream(
    stream:
      | { title: string; startDate: number; canManage?: boolean }
      | undefined,
  ): this {
    this.stream = stream;
    return this;
  }

  /** Человек ведёт `count` потоков. */
  withMentoredStreams(count: number): this {
    this.mentored = count;
    return this;
  }

  /** Человек автор `count` курсов: «Курс 1», «Курс 2» … */
  withCourses(count: number): this {
    this.courses = titlesOf(count, 'Курс');
    return this;
  }

  /** Человек автор курсов с этими названиями. */
  withCourseTitles(titles: readonly string[]): this {
    this.courses = titles;
    return this;
  }

  /** Программа курса номер `n` (с нуля): идентификаторы его модулей. */
  withCourseProgram(n: number, moduleIds: readonly string[]): this {
    this.programs = { ...this.programs, [n]: moduleIds };
    return this;
  }

  /** Использование курса номер `n` (с нуля) — ответ `getCourseUsage`; по умолчанию нули. */
  withCourseUsage(n: number, usage: CourseUsage): this {
    this.usages = { ...this.usages, [n]: usage };
    return this;
  }

  /** Набор профиля с кодом и мир, отвечающий на чтения и команды. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(ProfileTestSet.codes());
    kit.ucs.answer(GetUserUcDef, () => ok(this.person));
    kit.ucs.answer(GetTelegramNicksUcDef, (call) =>
      ok({
        nicks: (call.input as { userIds: string[] }).userIds.flatMap(
          (userId) => {
            const nick = this.nicks[userId];
            return nick === undefined ? [] : [{ userId, nick }];
          },
        ),
      }),
    );
    kit.ucs.answer(GetMyAccountUcDef, () => ok(this.person));
    kit.ucs.answer(RenameUserUcDef, () => ok(this.person));
    kit.ucs.answer(SetTimeZoneUcDef, (call) => {
      const { timeZone } = call.input as { timeZone?: string };
      this.person = personOf({ ...this.person, timeZone });
      return ok(this.person);
    });
    kit.ucs.answer(GetUserStudyUcDef, () =>
      ok({
        streams: [...this.study],
        ...(this.studySummary === undefined
          ? {}
          : { summary: this.studySummary }),
      }),
    );
    kit.ucs.answer(ListStreamsUcDef, () => ok(anyOf(this.mentored)));
    kit.ucs.answer(ListCoursesUcDef, () =>
      ok(
        this.courses.map((title, n) => ({
          uuid: courseIdOf(n),
          title,
          description: `Описание курса ${n + 1}`,
          authorId: this.person.uuid,
          status: 'published' as const,
          moduleIds: [...(this.programs[n] ?? [])],
          stages: [],
          createdAt: CREATED_AT,
          updatedAt: CREATED_AT,
          version: 1,
        })),
      ),
    );
    kit.ucs.answer(GetCourseUsageUcDef, (call) => {
      const { courseId } = call.input as { courseId: string };
      const n = Number(courseId.slice(-4));
      return ok(this.usages[n] ?? NO_USAGE);
    });
    kit.ucs.answer(GetUserMentoringUcDef, () =>
      ok({
        streams: [...this.mentoring],
        ...(this.mentoringSummary === undefined
          ? {}
          : { summary: this.mentoringSummary }),
      }),
    );
    kit.ucs.answer(ListReviewsAboutUcDef, () =>
      ok({ reviews: [...this.about] }),
    );
    kit.ucs.answer(GetReviewOccasionsUcDef, (call) => {
      const asked = (call.input as { campaignIds: string[] }).campaignIds;
      const known = this.about;
      return ok({
        occasions: asked
          .map((id) => known.find((review) => review.campaignId === id))
          .filter((review) => review !== undefined)
          .map((review) => ({
            campaignId: review.campaignId,
            context: 'stream_fate',
            scopeId: review.scopeId,
            subjectId: review.authorId,
            subjectOutcome: 'completed_passed',
            mentorId: MENTOR,
            openedAt: SETTLED_AT,
          })),
      });
    });
    kit.ucs.answer(GetStreamUcDef, (call) =>
      this.stream === undefined
        ? refuse(
            StreamErrors.NOT_FOUND.make({
              streamId: (call.input as { streamId: string }).streamId,
            }),
          )
        : ok({
            ...streamViewOf(0, {
              uuid: (call.input as { streamId: string }).streamId,
              status: 'completed',
              title: this.stream.title,
              startDate: this.stream.startDate,
            }),
            topicRemovalDay: undefined,
            canManage: this.stream.canManage ?? false,
            canActivate: false,
            canComplete: false,
            canDecideRequests: false,
            canReinstate: false,
            canArchive: false,
            canEditDescription: false,
            canEditEnrollment: false,
            isEnrolling: false,
            acceptsEntry: false,
          }),
    );
    kit.ucs.answer(GetUsersByIdsUcDef, (call) =>
      ok(
        (call.input as { userIds: string[] }).userIds.flatMap((id) => {
          const name = WORLD_NAMES[id];
          return name === undefined
            ? []
            : [{ uuid: id, name, createdAt: CREATED_AT }];
        }),
      ),
    );
    return kit;
  }
}
