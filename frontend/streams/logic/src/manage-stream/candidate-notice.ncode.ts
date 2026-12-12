import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  type CandidateNoticeNotificationDef,
  RemoveCandidateScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof CandidateNoticeNotificationDef;

/**
 * Код `candidateNotice`: название потока и имя студента читаются от имени
 * ментора, дни и `wasWarned` — из payload. Профиля студента нет — данных без
 * имени (представление пишет «Студент»). Ссылка — экран кандидата с потоком и
 * записью из payload.
 */
export class CandidateNoticeNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, {
      streamId: payload.streamId,
    });
    if (!stream.ok) return stream;
    const users = await read(GetUsersByIdsUcDef, {
      userIds: [payload.userId],
    });
    if (!users.ok) return users;
    const studentName = users.value.find(
      (user) => user.uuid === payload.userId,
    )?.name;
    return ok({
      ...(studentName === undefined ? {} : { studentName }),
      streamTitle: stream.value.title,
      days: payload.days,
      wasWarned: payload.wasWarned,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [
      RemoveCandidateScreenDef.at({
        streamId: payload.streamId,
        studentId: payload.studentId,
      }),
    ];
  }
}
