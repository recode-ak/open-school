import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import type { RoundMissedNotificationDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { NotificationCode, type NotificationLoadContext } from 'dmg-ui';
import { ReviewAnswer } from './review-answer';

type Note = typeof RoundMissedNotificationDef;

/**
 * Код «Окно закрылось»: стоят ли слова в ответе человека, polis говорит только ему
 * самому. Не ответил — сообщение без этого: сказать «не написан» о написанном нельзя.
 *
 * @see ./round-missed.ncode.test.ts
 */
export class RoundMissedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read, place }: NotificationLoadContext<Note>) {
    const { askedId, streamId, closedAt } = payload;
    const [mine, stream] = await Promise.all([
      read(GetMyAnswerUcDef, { askedId }),
      read(GetStreamUcDef, { streamId }),
    ]);
    const answer = mine.ok ? ReviewAnswer.of(mine.value) : undefined;
    return ok({
      ...(stream.ok && { streamTitle: stream.value.title }),
      closedOn: LocalZone.of(place.timeZone).formatDayTime(closedAt),
      ...(answer && { written: answer.done > 0 }),
    });
  }
}
