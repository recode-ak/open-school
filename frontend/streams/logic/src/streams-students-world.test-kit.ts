import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  ListReviewsAboutUcDef,
  type ReviewSnapshot,
} from '@o-scl/domain/peer-review/contract';
import {
  GetStreamProgressUcDef,
  GetStudentProgressUcDef,
  GetUserStudyUcDef,
  ListStreamsUcDef,
  type Standing,
  StreamErrors,
  type StreamProgressRow,
  type StreamProgressSummary,
  StudentErrors,
  type StudentStatus,
  type StudentView,
  type UserStudySummary,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import { ok } from 'dmg-core';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  refuse,
  START,
  StreamsWorld,
  streamOf,
} from './streams-world.test-kit';

// Мир студентов потока: к миру потоков добавлены два чтения. `getStreamProgress`
// отдаёт строки и сводку в порядке, который задал тест (порядок «внимания
// ментора» — дело домена, мир его не пересчитывает), сводка считается по
// строкам. `getStudentProgress` отвечает по записи студента любого потока мира:
// запись, расчёты и карточка согласованы с положением строки; чего тест не
// задал, то взято по умолчанию. Имена — ответ `getUsersByIds` только по
// запрошенным пользователям и только тем, у кого имя задано. Чтение состава
// отвечает, чтобы его вызов был виден в журнале, а не обрывал экран. Человек
// с записями в нескольких потоках — семена с одним `user`; порядок его участий
// для `getUserStudy` задаёт `withUserStudy` (порядок домена мир не пересчитывает).
// Отзывы о студенте за поток — семя `reviews`: `listReviewsAbout` отдаёт столько
// отзывов, сколько задано у записи человека в потоке. Достижения человека
// (ментор, автор) — `withAchievements`. Имена вымышленные.

/** Прогресс по шагам или проектам без процента: процент мир считает сам. */
type Count = { readonly completed: number; readonly total: number };

/** Признак исхода записи: завершения или ухода. */
export type OutcomeSign = StudentView['outcome']['signs'][number];

/** Что отвечает `getStudentProgress`, помимо положения строки. */
export type StudentDetail = {
  /** Прогресс по шагам модуля; нет — как у строки. */
  readonly module?: Count;
  /** Прогресс по проектам модуля; нет — «1 из 4». */
  readonly projects?: Count;
  /** Текущий проект записи; нет — программа пройдена или проекта нет. */
  readonly project?: { readonly title: string } & Count;
  /** Название текущего урока; нет — урока нет. */
  readonly lesson?: string;
  /** Зачислен, поток ещё не запущен: запись `enrolled`. */
  readonly enrolled?: true;
  /** Признаки исхода записи: причина ухода и «не начинал». */
  readonly signs?: readonly OutcomeSign[];
};

/** Студент мира: положение, процент, имя и расчёты; записи и пользователя мир нумерует сам. */
export type StudentSeed = {
  readonly standing: Standing;
  readonly percent?: number;
  /** Нет — профиля у пользователя нет: `getUsersByIds` его не возвращает. */
  readonly name?: string;
  /** Номер записи и пользователя; нет — место в списке потока. */
  readonly no?: number;
  /** Номер пользователя записи; нет — как `no`. Одинаковый `user` у семян разных потоков — один человек. */
  readonly user?: number;
  /** Момент зачисления; нет — начало мира. */
  readonly enrolledAt?: number;
  /** Момент выпуска (`getStudentProgress.progress.graduatedAt`); нет — поля нет. */
  readonly graduatedAt?: number;
  /** Время на шагах, мс (`getStudentProgress.progress.studyMs`); нет — поля нет. */
  readonly studyMs?: number;
  /** Отзывов о студенте за этот поток в роли студента (`listReviewsAbout`); нет — 0. */
  readonly reviews?: number;
  /** Часов с последней активности; нет — 0. */
  readonly hours?: number;
  /** Полных дней без занятий (`inactiveDays` домена); нет — полные сутки из `hours`. */
  readonly days?: number;
  /** Активности не было: часы ничего не означают. */
  readonly noActivity?: true;
  /** Причина отставания отстающего: без занятий или темп ниже группы. */
  readonly lagReason?: 'idle' | 'pace';
  /** Последний день идущей паузы (`ГГГГ-ММ-ДД`) у положения `paused`: строка и `pause.current`. */
  readonly pauseLastDay?: string;
  /** В нынешнем простое была пауза (`lag.afterPause`). */
  readonly afterPause?: true;
  /** Паузы в потоке: число и дни (`pause.count`, `pause.days`); нет — пауз не было. */
  readonly pauses?: { readonly count: number; readonly days: number };
  /** Начало счёта простоя карточки (`card.idleFrom`) — счёт не от последнего занятия. */
  readonly idleFrom?: number;
  /** Последний день паузы в нынешнем простое (`card.pauseInIdleLastDay`). */
  readonly pauseInIdleLastDay?: string;
  /** Медиана минут на шаг (карточка `getStudentProgress`); нет — шагов со временем нет. */
  readonly median?: number;
  /** Расчёты записи для `getStudentProgress`. */
  readonly detail?: StudentDetail;
};

/** Положения учащихся (в сводке — `studying`), включая ждущих итога. */
const STUDYING: readonly Standing[] = [
  'critical',
  'awaiting_outcome',
  'lagging',
  'on_track',
  'paused',
];

/** Статус записи по положению строки. */
const STATUS_OF: Readonly<Record<Standing, StudentStatus>> = {
  critical: 'active',
  awaiting_outcome: 'active',
  lagging: 'active',
  on_track: 'active',
  paused: 'active',
  passed: 'advanced',
  not_mastered: 'not_advanced',
  unfinished: 'unfinished',
  left: 'abandoned',
};

const T0 = Date.UTC(2026, 7, 26, 10);

/** Диапазоны времени на шаг формой домена, без шагов: карточка студента их не читает — только медиану. */
const STEP_TIME_BANDS = [
  { fromMinutes: 0, toMinutes: 1, count: 0 },
  { fromMinutes: 1, toMinutes: 5, count: 0 },
  { fromMinutes: 5, toMinutes: 15, count: 0 },
  { fromMinutes: 15, count: 0 },
];

/** Отзыв о человеке: содержимое экрана не интересует, важно число. */
const reviewOf = (n: number): ReviewSnapshot => ({
  reviewId: `00000000-0000-4000-8000-0000000a${String(n).padStart(4, '0')}`,
  scopeId: '00000000-0000-4000-8000-0000000b0001',
  campaignId: `00000000-0000-4000-8000-0000000c${String(n).padStart(4, '0')}`,
  authorId: '00000000-0000-4000-8000-0000000a0002',
  direction: 'mentor_student',
  text: `Отзыв ${n}`,
  createdAt: T0,
});

/** Запись студента мира по номеру (с нуля). */
export const studentRecordOf = (i: number): string =>
  `00000000-0000-4000-8000-0000000f${String(i).padStart(4, '0')}`;

/** Пользователь студента мира по номеру (с нуля). */
export const studentUserOf = (i: number): string =>
  `00000000-0000-4000-8000-00000010${String(i).padStart(4, '0')}`;

/** Запись профиля студента мира по номеру: так её отдаёт `getUsersByIds`. */
export const studentProfileOf = (i: number, name: string): UserView => ({
  uuid: studentUserOf(i),
  name,
  telegramId: 5_000_000_000 + i,
  roles: ['GUEST'],
  createdAt: 0,
  updatedAt: 0,
  version: 1,
});

/** `count` студентов в одном положении: имена «Студент 1…», проценты 50. */
export const students = (
  count: number,
  standing: Standing = 'on_track',
): readonly StudentSeed[] =>
  Array.from({ length: count }, (_, i) => ({
    standing,
    percent: 50,
    name: `Студент ${i + 1}`,
  }));

/** Сводка по положениям, как её считает домен: `awaitingOutcome` — часть `studying`. */
const summaryOf = (seeds: readonly StudentSeed[]): StreamProgressSummary => {
  const count = (standings: readonly Standing[]) =>
    seeds.filter((seed) => standings.includes(seed.standing)).length;
  return {
    total: seeds.length,
    studying: count(STUDYING),
    left: count(['left']),
    passed: count(['passed']),
    notMastered: count(['not_mastered']),
    unfinished: count(['unfinished']),
    awaitingOutcome: count(['awaiting_outcome']),
    paused: count(['paused']),
  };
};

/** Прогресс с процентом, как его отдаёт домен. */
const progressOf = ({ completed, total }: Count) => ({
  completed,
  total,
  percent: total === 0 ? 0 : Math.round((completed / total) * 100),
});

/** Запись студента потока мира: положение строки, расчёты — в `getStudentProgress`. */
type Entry = {
  readonly streamId: string;
  readonly index: number;
  readonly no: number;
  readonly seed: StudentSeed;
};

export class StudentsWorld extends StreamsWorld {
  readonly seeds = new Map<string, readonly StudentSeed[]>();
  /** Первый номер записей потока: у потоков мира номера не пересекаются. */
  private readonly from = new Map<string, number>();
  /** `getStudentProgress` отвечает записью без расчётов по снимку потока. */
  private withoutCalc = false;
  /** Участия человека для `getUserStudy`: номера записей в порядке домена. */
  private userStudyOrder: readonly number[] = [];
  private userStudySummary: UserStudySummary | undefined;
  /** Достижения человека для `ProfileAchievements`: потоков ведёт, курсов написал. */
  private achievements = { mentored: 0, courses: 0 };

  /**
   * Студенты потока `streamId` в порядке ответа `getStreamProgress`; записи
   * нумеруются с `from` (по умолчанию с нуля), если у семени нет своего `no`.
   */
  withStudents(
    streamId: string,
    seeds: readonly StudentSeed[],
    from = 0,
  ): this {
    this.seeds.set(streamId, seeds);
    this.from.set(streamId, from);
    return this;
  }

  /** Расчётов по снимку потока нет: `getStudentProgress` отдаёт одну запись. */
  withoutProgressCalc(): this {
    this.withoutCalc = true;
    return this;
  }

  /**
   * Участия человека — записи по номерам (`no`) в порядке ответа `getUserStudy`
   * (живые первыми, затем свежие — порядок домена мир не пересчитывает) и итоги
   * учёбы. Строка участия — только запись и поток.
   */
  withUserStudy(order: readonly number[], summary?: UserStudySummary): this {
    this.userStudyOrder = order;
    this.userStudySummary = summary;
    return this;
  }

  /** Достижения человека: сколько потоков ведёт, курсов написал. */
  withAchievements(
    counts: Partial<{ mentored: number; courses: number }>,
  ): this {
    this.achievements = { ...this.achievements, ...counts };
    return this;
  }

  /** Сводка по студентам потока мира — как её отдаст домен. */
  summaryFor(streamId: string): StreamProgressSummary {
    return summaryOf(this.seeds.get(streamId) ?? []);
  }

  override kit(): RuntimeKit {
    const kit = super.kit();
    kit.ucs.answer(GetStreamProgressUcDef, (call) => {
      const { streamId } = call.input as { streamId: string };
      if (!this.streams.has(streamId)) {
        return refuse(StreamErrors.NOT_FOUND.make({ streamId }));
      }
      return ok({
        summary: this.summaryFor(streamId),
        students: this.entriesOf(streamId).map((entry) => this.row(entry)),
      });
    });
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const { userIds } = call.input as { userIds: readonly string[] };
      const named = this.entries().flatMap(({ seed, no }) =>
        seed.name !== undefined &&
        userIds.includes(studentUserOf(seed.user ?? no))
          ? [studentProfileOf(seed.user ?? no, seed.name)]
          : [],
      );
      return ok([...named, ...this.requestProfiles(userIds)]);
    });
    kit.ucs.answer(GetUserStudyUcDef, () =>
      ok({
        streams: this.userStudyOrder.map((no) => {
          const entry = this.entries().find((item) => item.no === no);
          return {
            studentId: studentRecordOf(no),
            streamId: entry?.streamId ?? '',
          };
        }),
        ...(this.userStudySummary === undefined
          ? {}
          : { summary: this.userStudySummary }),
      }),
    );
    kit.ucs.answer(ListReviewsAboutUcDef, (call) => {
      const input = call.input as { userId: string; scopeId?: string };
      const count = this.entries()
        .filter(
          ({ seed, no, streamId }) =>
            studentUserOf(seed.user ?? no) === input.userId &&
            (input.scopeId === undefined || input.scopeId === streamId),
        )
        .reduce((sum, { seed }) => sum + (seed.reviews ?? 0), 0);
      return ok({
        reviews: Array.from({ length: count }, (_, n) => reviewOf(n)),
      });
    });
    kit.ucs.answer(ListStreamsUcDef, (call) => {
      const input = call.input as { mentorId?: string; status?: string };
      if (input.mentorId === undefined) {
        return ok(
          [...this.streams.values()].filter(
            (stream) =>
              input.status === undefined || stream.status === input.status,
          ),
        );
      }
      return ok(
        Array.from({ length: this.achievements.mentored }, (_, n) =>
          streamOf(100 + n, { mentorId: input.mentorId }),
        ),
      );
    });
    kit.ucs.answer(ListCoursesUcDef, () =>
      ok(
        Array.from({ length: this.achievements.courses }, (_, n) => ({
          uuid: `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`,
          title: `Курс ${n + 1}`,
          description: `Описание курса ${n + 1}`,
          authorId: MENTOR,
          status: 'published' as const,
          moduleIds: [],
          stages: [],
          createdAt: START,
          updatedAt: START,
          version: 1,
        })),
      ),
    );
    kit.ucs.answer(GetStudentProgressUcDef, (call) => {
      const { studentId } = call.input as { studentId: string };
      const entry = this.entries().find(
        (item) => studentRecordOf(item.no) === studentId,
      );
      if (entry === undefined) return refuse(StudentErrors.NOT_FOUND.make());
      const student = this.recordOf(entry);
      return ok(
        this.withoutCalc
          ? { student }
          : { student, progress: this.calc(entry) },
      );
    });
    return kit;
  }

  private entries(): readonly Entry[] {
    return [...this.seeds.keys()].flatMap((id) => this.entriesOf(id));
  }

  private entriesOf(streamId: string): readonly Entry[] {
    const from = this.from.get(streamId) ?? 0;
    return (this.seeds.get(streamId) ?? []).map((seed, index) => ({
      streamId,
      index,
      no: seed.no ?? from + index,
      seed,
    }));
  }

  /** Дни без занятий: заданы — как есть, иначе полные сутки из часов, как у домена. */
  private daysOf(seed: StudentSeed): number {
    return seed.days ?? Math.floor((seed.hours ?? 0) / 24);
  }

  private lagLevelOf(seed: StudentSeed): 'critical' | 'lagging' | 'on_track' {
    if (seed.standing === 'critical') return 'critical';
    return seed.standing === 'lagging' ? 'lagging' : 'on_track';
  }

  private row({ no, seed }: Entry): StreamProgressRow {
    const percent = seed.percent ?? 50;
    return {
      studentId: studentRecordOf(no),
      userId: studentUserOf(seed.user ?? no),
      standing: seed.standing,
      progress: { completed: percent, total: 100, percent },
      lag: {
        lagLevel: this.lagLevelOf(seed),
        hoursSinceLastActivity: seed.hours ?? 0,
        inactiveDays: this.daysOf(seed),
        hasActivity: seed.noActivity !== true,
        ...(seed.lagReason === undefined ? {} : { lagReason: seed.lagReason }),
        ...(seed.afterPause === undefined ? {} : { afterPause: true as const }),
      },
      ...(seed.pauseLastDay === undefined
        ? {}
        : { pauseLastDay: seed.pauseLastDay }),
    };
  }

  /** Запись студента: статус по положению строки, признаки — из расчётов. */
  private recordOf({ no, streamId, seed }: Entry) {
    const status: StudentStatus =
      seed.detail?.enrolled === true ? 'enrolled' : STATUS_OF[seed.standing];
    const live = status === 'enrolled' || status === 'active';
    return {
      uuid: studentRecordOf(no),
      streamId,
      userId: studentUserOf(seed.user ?? no),
      enrolledAt: seed.enrolledAt ?? T0,
      status,
      currentStepId: '00000000-0000-4000-8000-0000000e0002',
      steps: [],
      createdAt: T0,
      updatedAt: T0,
      version: 1,
      session: {},
      outcome: {
        category: live
          ? ('in_progress' as const)
          : status === 'abandoned'
            ? ('abandoned' as const)
            : ('completed' as const),
        signs: [...(seed.detail?.signs ?? [])],
      },
      inProgress: live,
      enrolled: status === 'enrolled',
      neverStarted: false,
      passed: status === 'advanced',
    };
  }

  /** Пауза записи: пауз не было — `NO_PAUSE`; идущая — у положения `paused`. */
  private pauseOf(seed: StudentSeed) {
    return {
      ...NO_PAUSE,
      ...(seed.pauses ?? {}),
      ...(seed.pauseLastDay === undefined
        ? {}
        : {
            current: {
              lastDay: seed.pauseLastDay,
              until: T0,
              number: seed.pauses?.count ?? 1,
              extensions: 0,
            },
          }),
    };
  }

  /** Расчёты по снимку потока: модуль, проекты, карточка; «ждёт итога» — по положению строки. */
  private calc({ seed }: Entry) {
    const detail = seed.detail ?? {};
    const percent = seed.percent ?? 50;
    const module = progressOf(
      detail.module ?? { completed: percent, total: 100 },
    );
    return {
      module,
      projects: progressOf(detail.projects ?? { completed: 1, total: 4 }),
      awaitsOutcome: seed.standing === 'awaiting_outcome',
      standing: seed.standing,
      ...(seed.graduatedAt === undefined
        ? {}
        : { graduatedAt: seed.graduatedAt }),
      ...(seed.studyMs === undefined ? {} : { studyMs: seed.studyMs }),
      card: {
        moduleProgress: module,
        ...(detail.project === undefined
          ? {}
          : {
              currentProject: {
                title: detail.project.title,
                progress: progressOf(detail.project),
              },
            }),
        ...(detail.lesson === undefined
          ? {}
          : { currentLesson: { title: detail.lesson } }),
        medianTimeMinutes: seed.median ?? null,
        stepTimeBands: STEP_TIME_BANDS,
        hoursSinceLastActivity: seed.hours ?? 0,
        inactiveDays: this.daysOf(seed),
        lagLevel: this.lagLevelOf(seed),
        ...(seed.lagReason === undefined ? {} : { lagReason: seed.lagReason }),
        ...(seed.noActivity === true
          ? {}
          : { hoursSinceLastStudy: seed.hours ?? 0 }),
        ...(seed.idleFrom === undefined ? {} : { idleFrom: seed.idleFrom }),
        idleFromStudy: seed.idleFrom !== undefined,
        ...(seed.pauseInIdleLastDay === undefined
          ? {}
          : { pauseInIdleLastDay: seed.pauseInIdleLastDay }),
        sessions: { count: 0, closed: 0, unclosed: 0 },
      },
      pause: this.pauseOf(seed),
      tree: { projects: [] },
    };
  }
}
