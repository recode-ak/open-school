import {
  type GroupJoinRequestNotificationDef,
  GroupRequestScreenDef,
} from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { GroupApplicant } from './group-applicant';

type Note = typeof GroupJoinRequestNotificationDef;

/**
 * Код `groupJoinRequest`: имя и ник подавшего — из профиля, который заводит
 * регистрация гостя по заявке; читается от имени получателя. Нет профиля —
 * данных без имени (текст — только факт заявки). Ссылка — экран заявки по
 * участнику из события. Получателей решает `listSchoolOrganizers`.
 */
export class GroupJoinRequestNotificationCode extends NotificationCode<Note> {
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
