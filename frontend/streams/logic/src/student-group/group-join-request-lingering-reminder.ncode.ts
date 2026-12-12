import {
  type GroupJoinRequestLingeringReminderNotificationDef,
  GroupRequestScreenDef,
} from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { GroupApplicant } from './group-applicant';

type Note = typeof GroupJoinRequestLingeringReminderNotificationDef;

/**
 * Код `groupJoinRequestLingeringReminder`: данные и ссылка — как у
 * `groupJoinRequest` (имя и ник подавшего из профиля, экран заявки по
 * участнику из события); отличается событие и текст. Получателей решает
 * `listSchoolOrganizers`.
 */
export class GroupJoinRequestLingeringReminderNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    return GroupApplicant.load(read, payload.userId);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    const { participantId } = payload;
    return [GroupRequestScreenDef.at({ participantId })];
  }
}
