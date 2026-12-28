import { StudentActionCancelledNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { CancelledText } from './cancelled-text';

/** Запись, выход, приём, возврат или итог студента не состоялись. */
export const StudentActionCancelledView = NotificationPresenter.for(
  StudentActionCancelledNotificationDef,
  (notice) => new CancelledText(notice).text(),
);
