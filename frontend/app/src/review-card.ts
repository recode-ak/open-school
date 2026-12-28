import {
  AUTHOR_ROLE,
  RECIPIENT_ROLE,
  type RecipientReviewsGroup,
  type ReviewOccasions,
} from '@o-scl/domain/peer-review/contract';
import type { ReviewCard, ReviewPersonStatus } from '@o-scl/ui';
import type { People } from './people';
import type {
  OccasionStream,
  PlacedReview,
  SilentStream,
  StreamMember,
} from './review-card.types';

type Occasion = ReviewOccasions['occasions'][number];
/** Карточке хватает имён людей. */
type PeopleNames = Pick<People, 'nameOf'>;
type Side = ReviewCard['author']['role'];

/** Статус студента в потоке → статус участника на карточке. */
const MEMBER_STATUSES: Readonly<
  Record<StreamMember['status'], ReviewPersonStatus>
> = {
  enrolled: 'never_started',
  active: 'studying',
  advanced: 'completed_passed',
  not_advanced: 'completed_not_passed',
  unfinished: 'completed_not_passed',
  abandoned: 'dropped',
};

/**
 * Лента отзывов (поток, школа): порядок карточек и номер показа. Чтений не делает:
 * UC читает код экрана.
 */
export class ReviewFeed {
  private constructor(readonly items: readonly PlacedReview[]) {}

  /** Отзывы выхода UC — лентой по одному, новые сверху (при равенстве — по id). */
  static newestFirst(groups: readonly RecipientReviewsGroup[]): ReviewFeed {
    return new ReviewFeed(
      groups
        .flatMap((group) =>
          group.reviews.map((review) => ({
            recipientId: group.recipientId,
            review,
          })),
        )
        .sort(
          (a, b) =>
            b.review.createdAt - a.review.createdAt ||
            a.review.reviewId.localeCompare(b.review.reviewId),
        ),
    );
  }

  /** Номер показа: отзыв по id, иначе номер адреса, за концом — последний. */
  indexOf(page: number, reviewId?: string): number {
    const found =
      reviewId === undefined
        ? -1
        : this.items.findIndex((item) => item.review.reviewId === reviewId);
    return found >= 0 ? found : Math.min(page, this.items.length - 1);
  }
}

/**
 * Карточка одного отзыва — одна сборка общей `ReviewCard` на все экраны
 * (отзывы потока, профиль, школа): шапка повода — поток, ментор и срок учёбы
 * (со старта потока до итога — открытия кампании); роли из направления, у
 * автора-студента — снимок исхода, у адресата-субъекта — исход кампании, у
 * одногруппника — статус в потоке сейчас (нужен состав потока,
 * `needsMembers`; без состава статуса нет).
 *
 * @see ./review-card.test.ts
 */
export class ReviewCardOf {
  constructor(
    private readonly placed: PlacedReview,
    private readonly occasion: Occasion | undefined,
  ) {}

  /** Адресат — одногруппник: его статус берётся из состава потока. */
  get needsMembers(): boolean {
    return (
      RECIPIENT_ROLE[this.placed.review.direction] === 'student' &&
      this.placed.recipientId !== this.occasion?.subjectId
    );
  }

  /**
   * Люди карточки для одного чтения имён: автор, адресат, ментор потока.
   * Субъект кампании — всегда автор или адресат.
   */
  get people(): string[] {
    const ids = [this.placed.review.authorId, this.placed.recipientId];
    if (this.occasion !== undefined) ids.push(this.occasion.mentorId);
    return [...new Set(ids)];
  }

  build(
    people: PeopleNames,
    members: readonly StreamMember[] = [],
    stream?: OccasionStream | SilentStream,
  ): ReviewCard {
    const { review, recipientId } = this.placed;
    const author = AUTHOR_ROLE[review.direction];
    const recipient = RECIPIENT_ROLE[review.direction];
    return {
      ...(this.occasion === undefined
        ? {}
        : { occasion: ReviewCardOf.occasionOf(this.occasion, people, stream) }),
      writtenAt: review.createdAt,
      author: ReviewCardOf.person(
        people.nameOf(review.authorId),
        author,
        author === 'student' ? review.authorOutcome : undefined,
      ),
      recipient: ReviewCardOf.person(
        people.nameOf(recipientId),
        recipient,
        recipient === 'student' ? this.recipientStatus(members) : undefined,
      ),
      text: review.text,
    };
  }

  /** Шапка повода: начало учёбы — старт потока, если он не позже итога. */
  private static occasionOf(
    occasion: Occasion,
    people: PeopleNames,
    given: OccasionStream | SilentStream | undefined,
  ): NonNullable<ReviewCard['occasion']> {
    const mentor = people.nameOf(occasion.mentorId);
    const silent = given !== undefined && 'silent' in given;
    const stream = silent ? undefined : given;
    const startedBefore =
      stream !== undefined && stream.startDate <= occasion.openedAt;
    return {
      context: occasion.context,
      ...(silent ? { streamSilent: true } : {}),
      ...(stream === undefined ? {} : { stream: stream.title }),
      ...(mentor === undefined ? {} : { mentor }),
      ...(startedBefore ? { studiedFrom: stream.startDate } : {}),
      settledAt: occasion.openedAt,
    };
  }

  private recipientStatus(
    members: readonly StreamMember[],
  ): ReviewPersonStatus | undefined {
    if (this.placed.recipientId === this.occasion?.subjectId) {
      return this.occasion.subjectOutcome;
    }
    const member = members.find((m) => m.userId === this.placed.recipientId);
    if (member === undefined) return undefined;
    return member.neverStarted
      ? 'never_started'
      : MEMBER_STATUSES[member.status];
  }

  private static person(
    name: string | undefined,
    role: Side,
    status: ReviewPersonStatus | undefined,
  ): ReviewCard['author'] {
    return {
      ...(name === undefined ? {} : { name }),
      role,
      ...(status === undefined ? {} : { status }),
    };
  }
}
