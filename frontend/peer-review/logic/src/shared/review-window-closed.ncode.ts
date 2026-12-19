import {
  GetWindowMissUcDef,
  PeerReviewTaskRefs,
  type WindowMiss,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { LocalZone } from '@o-scl/kernel';
import type { ReviewWindowClosedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  NotificationCode,
  type NotificationDataOf,
  type NotificationLoadContext,
} from 'dmg-ui';
import * as v from 'valibot';

type Note = typeof ReviewWindowClosedNotificationDef;
type Missing = NotificationDataOf<Note>['missing'];

/** Имя подопечного, когда профиль не прочитался. */
const NO_NAME = 'Студент';

/**
 * Код `reviewWindowClosed`: на закрытое «истекло» дело окна читает от имени
 * получателя, что у него не написано (`getWindowMiss` по `refs.campaignId`;
 * отказ — сообщения нет); день закрытия — в зоне получателя (D-90),
 * «21 дек.»; название потока — из `getStream` (отказ — без названия); ментору
 * — имя подопечного (`getUsersByIds`, отказ — «Студент»), студенту — счёт.
 * Ссылок нет.
 */
export class ReviewWindowClosedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read, place }: NotificationLoadContext<Note>) {
    // Получателей без окна в refs не бывает (`listWindowMissers`); иначе — дефект.
    const { campaignId } = v.parse(
      PeerReviewTaskRefs.mentorReview,
      payload.refs,
    );
    const miss = await read(GetWindowMissUcDef, { campaignId });
    if (!miss.ok) return miss;
    const closedOn = LocalZone.of(place.timeZone).formatShortDate(
      miss.value.closedAt,
    );
    const stream = await read(GetStreamUcDef, {
      streamId: miss.value.streamId,
    });
    const missing = await ReviewWindowClosedNotificationCode.missing(
      miss.value,
      read,
    );
    return ok({
      closedOn,
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      missing,
    });
  }

  /** Что не написано: ментору — о ком, студенту — сколько из скольких. */
  private static async missing(
    miss: WindowMiss,
    read: NotificationLoadContext<Note>['read'],
  ): Promise<Missing> {
    const { role, subjectId, written, total } = miss;
    if (role === 'subject') return { role, written, total };
    const users = await read(GetUsersByIdsUcDef, { userIds: [subjectId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === subjectId) : undefined)
        ?.name ?? NO_NAME;
    return { role, name };
  }
}
