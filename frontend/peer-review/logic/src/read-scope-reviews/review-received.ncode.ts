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
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ReviewReceivedNotificationDef;
type Relation = 'classmate' | 'student' | 'mentor';

/** Кем автор приходится адресату. */
class ReviewRelation {
  private constructor() {}

  /** По направлению отзыва: студент студенту — одногруппник, иначе роль автора. */
  static of(direction: ReviewDirection): Relation {
    return AUTHOR_ROLE[direction] === 'student' &&
      RECIPIENT_ROLE[direction] === 'student'
      ? 'classmate'
      : AUTHOR_ROLE[direction];
  }
}

/** Код `reviewReceived`: имя автора читается от имени адресата, роль — из направления; ссылка — карточка этого отзыва в отзывах потока. */
export class ReviewReceivedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const users = await read(GetUsersByIdsUcDef, {
      userIds: [payload.authorId],
    });
    if (!users.ok) return users;
    const name = users.value.find(
      (user) => user.uuid === payload.authorId,
    )?.name;
    return ok({
      ...(name === undefined ? {} : { name }),
      relation: ReviewRelation.of(payload.direction),
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [
      ScopeReviewsScreenDef.at({
        streamId: payload.scopeId,
        page: 0,
        reviewId: payload.reviewId,
      }),
    ];
  }
}
