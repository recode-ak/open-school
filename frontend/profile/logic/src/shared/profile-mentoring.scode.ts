import {
  GetStreamUcDef,
  GetUserMentoringUcDef,
  type UserMentoringRow,
} from '@o-scl/domain/stream/contract';
import {
  CardGuard,
  PageWindow,
  ProfileAchievements,
  ProfileWindows,
  ReviewCardFeed,
  ReviewCardStreams,
  type ReviewsCount,
  Silence,
  Visible,
} from '@o-scl/fe-app';
import {
  ProfileAuthoringScreenDef,
  ProfileMentoringScreenDef,
  ProfileReviewsScreenDef,
  StreamCardScreenDef,
  StudentCardScreenDef,
} from '@o-scl/ui';
import { type DomainError, err, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  type AvailabilityFns,
  type DataOf,
  type LoadContext,
  ScreenCode,
} from 'dmg-ui';

type Screen = typeof ProfileMentoringScreenDef;
type Data = DataOf<Screen>;
type Row = NonNullable<Data['row']>;

/**
 * Код окна «Менторство»: обязательное чтение `getUserMentoring` — ровно один
 * раз, отказ — отказ экрана. Два числа отзывов о менторе — по всем потокам и по
 * показанному — экран не ломают: не получены — признак `reviewsSilent`. `getStream`
 * показанного потока — признак `canManage` для «Студентов»; молчащий сервис
 * потоков — отказ экрана и здесь. Карточка — поток номер `page` (за концом —
 * последний); итоги за все потоки — на каждой.
 *
 * @see ./profile-mentoring.scode.test.ts
 */
export class ProfileMentoringScreenCode extends ScreenCode<Screen> {
  override readonly actions: Partial<ActionSteps<Screen>> = {
    prev: {
      done: ({ params, data }) =>
        ProfileMentoringScreenDef.at({
          userId: params.userId,
          page: data.index - 1,
        }),
    },
    next: {
      done: ({ params, data }) =>
        ProfileMentoringScreenDef.at({
          userId: params.userId,
          page: data.index + 1,
        }),
    },
    reviews: {
      done: ({ params, data }) =>
        ProfileReviewsScreenDef.at({
          userId: params.userId,
          streamId: ProfileMentoringScreenCode.shown(data).streamId,
          role: 'mentor',
          page: 0,
        }),
    },
    students: {
      done: ({ data }) =>
        StudentCardScreenDef.at({
          streamId: ProfileMentoringScreenCode.shown(data).streamId,
        }),
    },
    stream: {
      done: ({ data }) =>
        StreamCardScreenDef.at({
          streamId: ProfileMentoringScreenCode.shown(data).streamId,
        }),
    },
    study: {
      done: ({ params }) => StudentCardScreenDef.at({ userId: params.userId }),
    },
    authoring: {
      done: ({ params }) =>
        ProfileAuthoringScreenDef.at({ userId: params.userId, page: 0 }),
    },
  };

  override readonly availability: Partial<AvailabilityFns<Screen>> = {
    prev: ({ data }) => Visible.when(PageWindow.hasPrev(data.index)),
    next: ({ data }) =>
      Visible.when(PageWindow.hasNext(data.index, data.total)),
    reviews: ({ data }) => Visible.when((data.row?.reviews ?? 0) > 0),
    students: ({ data }) =>
      Visible.when(data.row !== undefined && data.canManage),
    stream: ({ data }) => Visible.when(data.row !== undefined),
    ...ProfileWindows.switches('mentor'),
  };

  override async load({
    params,
    read,
  }: LoadContext<Screen>): Promise<Result<Data, DomainError>> {
    const userId = params.userId;
    const [mentoring, others] = await Promise.all([
      read(GetUserMentoringUcDef, { userId }),
      ProfileAchievements.load(read, userId, 'mentor'),
    ]);
    if (!mentoring.ok) return mentoring;
    if (others.silence !== undefined) return err(others.silence.refusal);

    const { streams, summary } = mentoring.value;
    const {
      rows: [row],
      page: index,
    } = PageWindow.of(streams, params.page, 1);
    const counted = ReviewCardStreams.latest(streams);
    const [canManage, told, toldInRow] = await Promise.all([
      ProfileMentoringScreenCode.manages(read, row),
      ProfileMentoringScreenCode.reviewsOf(read, userId, counted.streams),
      ProfileMentoringScreenCode.reviewsOf(
        read,
        userId,
        row === undefined ? [] : [row],
      ),
    ]);
    if (!canManage.ok) return canManage;

    return ok({
      ...(others.kinds.length === 0 ? {} : { otherAchievements: others.kinds }),
      ...(row === undefined
        ? {}
        : {
            row: ProfileMentoringScreenCode.rowOf(row, toldInRow),
          }),
      ...(summary === undefined
        ? {}
        : {
            summary: {
              active: streams.filter((stream) => stream.status === 'active')
                .length,
              breakdown: summary.breakdown,
              ...ProfileMentoringScreenCode.asMentor(told, counted.onlyLatest),
            },
          }),
      index,
      total: streams.length,
      canManage: canManage.value,
    });
  }

  /** Сколько о человеке как о менторе сказали в этих потоках. */
  private static reviewsOf(
    read: LoadContext<Screen>['read'],
    userId: string,
    streams: readonly UserMentoringRow[],
  ): Promise<ReviewsCount> {
    return new ReviewCardFeed(read, {
      personIds: [userId],
      polisIds: streams.map(({ polisId }) => polisId),
      asCodes: ['mentor'],
    }).count();
  }

  /** Отзывы в итогах: ноль — строки нет, не получены — признак, а не ноль. */
  private static asMentor(
    { reviews, reviewsSilent }: ReviewsCount,
    onlyLatest: number | undefined,
  ): Partial<NonNullable<Data['summary']>> {
    if (reviewsSilent) return { reviewsSilent };
    if (reviews === 0) return {};
    return {
      reviewsAsMentor: reviews,
      ...(onlyLatest === undefined ? {} : { onlyLatest }),
    };
  }

  /**
   * Читатель управляет показанным потоком; потока нет или чтение отказало —
   * нет, сервис молчит — отказ.
   */
  private static async manages(
    read: LoadContext<Screen>['read'],
    row: UserMentoringRow | undefined,
  ): Promise<Result<boolean, DomainError>> {
    if (row === undefined) return ok(false);
    const stream = await read(GetStreamUcDef, { streamId: row.streamId });
    if (!stream.ok && Silence.is(stream.error)) return stream;
    return ok(stream.ok && stream.value.canManage);
  }

  /** Показанный поток: действия карточки доступны только при ней. */
  private static shown(data: Data): Row {
    return CardGuard.required(data.row, 'profileMentoring', 'потока');
  }

  private static rowOf(row: UserMentoringRow, reviews: ReviewsCount): Row {
    return {
      streamId: row.streamId,
      title: row.title,
      status: row.status,
      startDate: row.startDate,
      ...(row.completedAt === undefined
        ? {}
        : { completedAt: row.completedAt }),
      breakdown: row.breakdown,
      ...reviews,
    };
  }
}
