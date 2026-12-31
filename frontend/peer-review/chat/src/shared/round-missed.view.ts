import { RoundMissedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { streamLine } from './round-texts';

/** «Время для отзыва вышло». */
export const RoundMissedView = NotificationPresenter.for(
  RoundMissedNotificationDef,
  ({ streamTitle }) => `📋 Время для отзыва вышло.${streamLine(streamTitle)}`,
);
