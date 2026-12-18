import { SessionTimedOutNotificationDef, StudyHubScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationDone,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof SessionTimedOutNotificationDef;

/**
 * Код `sessionTimedOut`: итог, таймер и окно возврата — из payload события,
 * чтений нет; ссылка — хаб учёбы потока из payload. Окно возврата приходит
 * готовым (`returnWindowMinutes`): правило срока знает домен. Возврат
 * занятия, кончивший паузу, — заметка действия.
 */
export class SessionTimedOutNotificationCode extends NotificationCode<Note> {
  override async load({ payload }: NotificationLoadContext<Note>) {
    return ok({
      durationMinutes: payload.durationMinutes,
      steps: payload.steps,
      idleMinutes: payload.idleMinutes,
      returnMinutes: payload.returnWindowMinutes,
    });
  }

  /** «Я занимался — вернуть» кончил паузу — заметка после ответа действия. */
  override done(done: NotificationDone<Note>) {
    return done.output.pauseEnded === undefined
      ? undefined
      : SessionTimedOutNotificationDef.notes.pauseEnded.with();
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StudyHubScreenDef.at({ streamId: payload.streamId })];
  }
}
