import { StreamActionCancelledNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { CancelledText } from './cancelled-text';

/** Создание, запуск или завершение потока не состоялись. */
export const StreamActionCancelledView = NotificationPresenter.for(
  StreamActionCancelledNotificationDef,
  (notice) => new CancelledText(notice).text(),
);
