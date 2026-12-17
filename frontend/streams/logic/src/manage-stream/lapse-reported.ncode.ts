import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { type LapseReportedNotificationDef, ProfileScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof LapseReportedNotificationDef;

/**
 * Код `lapseReported`: имя студента и название потока — от имени ментора,
 * дни — из payload. Отказ чтения или профиля нет — поля нет (представление
 * пишет «Студент», текст без названия): предупреждение важнее украшения.
 * Ссылка — профиль студента: связаться с ним.
 *
 * @see ./lapse-reported.ncode.test.ts
 */
export class LapseReportedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const { streamId, userId, days } = payload;
    const stream = await read(GetStreamUcDef, { streamId });
    const users = await read(GetUsersByIdsUcDef, { userIds: [userId] });
    const studentName = users.ok
      ? users.value.find((user) => user.uuid === userId)?.name
      : undefined;
    return ok({
      ...(studentName === undefined ? {} : { studentName }),
      ...(stream.ok ? { streamTitle: stream.value.title } : {}),
      days,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [ProfileScreenDef.at({ userId: payload.userId })];
  }
}
