import {
  AUTHOR_ROLE,
  RECIPIENT_ROLE,
  type ReviewDirection,
} from '@o-scl/domain/peer-review/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  type ReviewReceivedNotificationDef,
  ScopeReviewsScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import type {
  Address,
  NotificationLoadContext,
  NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ReviewReceivedNotificationDef;
type Relation = 'classmate' | 'student' | 'mentor';

/** Payload уведомлений об отзыве — у `created` и `rewritten` одна форма. */
type Payload = NotificationPayloadOf<Note>;

/**
 * Разбор уведомлений адресату об отзыве — «новый отзыв» и «отзыв переписан»:
 * имя автора читается от имени адресата, кем автор приходится — из
 * направления, ссылка — карточка этого отзыва в отзывах потока.
 *
 * @see ./review-received.ncode.test.ts
 */
export class ReviewAuthorNotice {
  private constructor() {}

  /** Данные уведомления: имя автора (нет профиля — без имени) и кем приходится. */
  static async load(
    payload: Payload,
    read: NotificationLoadContext<Note>['read'],
  ) {
    const users = await read(GetUsersByIdsUcDef, {
      userIds: [payload.authorId],
    });
    if (!users.ok) return users;
    const name = users.value.find(
      (user) => user.uuid === payload.authorId,
    )?.name;
    return ok({
      ...(name === undefined ? {} : { name }),
      relation: ReviewAuthorNotice.relation(payload.direction),
    });
  }

  /** Ссылка — карточка этого отзыва в отзывах потока. */
  static links(payload: Payload): readonly Address[] {
    return [
      ScopeReviewsScreenDef.at({
        streamId: payload.scopeId,
        page: 0,
        reviewId: payload.reviewId,
      }),
    ];
  }

  /** Студент студенту — соученик, иначе роль автора. */
  private static relation(direction: ReviewDirection): Relation {
    return AUTHOR_ROLE[direction] === 'student' &&
      RECIPIENT_ROLE[direction] === 'student'
      ? 'classmate'
      : AUTHOR_ROLE[direction];
  }
}
