import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import {
  StreamNextScreenDef,
  type StudyOutcomeChangedNotificationDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof StudyOutcomeChangedNotificationDef;

/**
 * Код `studyOutcomeChanged`: название потока читается от имени студента, новый
 * и прежний итоги — из payload события. Других чтений нет. Ссылка — «Что
 * дальше?» потока из события.
 */
export class StudyOutcomeChangedNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    const stream = await read(GetStreamUcDef, { streamId: payload.streamId });
    if (!stream.ok) return stream;
    return ok({
      streamTitle: stream.value.title,
      outcome: payload.outcome,
      previousOutcome: payload.previousOutcome,
    });
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamNextScreenDef.at({ streamId: payload.streamId })];
  }
}
