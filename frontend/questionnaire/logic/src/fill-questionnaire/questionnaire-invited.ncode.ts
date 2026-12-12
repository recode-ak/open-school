import {
  type QuestionnaireInvitedNotificationDef,
  QuestionnaireScreenDef,
} from '@o-scl/ui';
import { ok } from 'dmg-core';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';

type Note = typeof QuestionnaireInvitedNotificationDef;

/** Код `questionnaireInvited`: данных нет, ссылка — экран анкеты с «Начать» и «Пропустить». */
export class QuestionnaireInvitedNotificationCode extends NotificationCode<Note> {
  override async load(_context: NotificationLoadContext<Note>) {
    return ok({});
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { questionnaireId } = payload;
    return [QuestionnaireScreenDef.at({ questionnaireId })];
  }
}
