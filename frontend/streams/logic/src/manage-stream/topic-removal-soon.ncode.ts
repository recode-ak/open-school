import {
  StreamNextScreenDef,
  type TopicRemovalSoonNotificationDef,
} from '@o-scl/ui';
import {
  type Address,
  NotificationCode,
  type NotificationLoadContext,
  type NotificationPayloadOf,
} from 'dmg-ui';
import { GraduateChoice } from './graduate-choice';

type Note = typeof TopicRemovalSoonNotificationDef;

/**
 * Код `topicRemovalSoon`: данные выпускника о выборе — `GraduateChoice`. Дня
 * нет — тему сняли между событием и чтением. Ссылка — «Что дальше?» потока из
 * payload.
 */
export class TopicRemovalSoonNotificationCode extends NotificationCode<Note> {
  override async load({ payload, read }: NotificationLoadContext<Note>) {
    return new GraduateChoice(read).load(payload.streamId);
  }

  override links(
    _data: unknown,
    payload: NotificationPayloadOf<Note>,
  ): readonly Address[] {
    return [StreamNextScreenDef.at({ streamId: payload.streamId })];
  }
}
