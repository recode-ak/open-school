import {
  type QuestionnaireContinueNotificationDef,
  QuestionnaireScreenDef,
} from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { ReminderData } from '../shared/reminder-data';

type Note = typeof QuestionnaireContinueNotificationDef;

/** Код `questionnaireContinue`: число оставшихся вопросов и курс читаются от имени получателя, ссылка — экран анкеты. */
export class QuestionnaireContinueNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    return ReminderData.load(payload, read);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { questionnaireId } = payload;
    return [QuestionnaireScreenDef.at({ questionnaireId })];
  }
}
