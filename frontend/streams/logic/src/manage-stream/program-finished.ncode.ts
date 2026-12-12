import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  type ProgramFinishedNotificationDef,
  StudyProgressScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof ProgramFinishedNotificationDef;

/**
 * Код `programFinished`: название потока и имя студента читаются от имени
 * ментора. Профиля студента нет — данных без имени (представление пишет
 * «Студент»). Ссылка — прогресс студента по записи из payload: оттуда
 * ментор ставит итог.
 */
export class ProgramFinishedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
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
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StudyProgressScreenDef.at({ studentId: payload.studentId })];
  }
}
