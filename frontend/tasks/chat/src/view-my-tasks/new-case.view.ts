import { NewCaseNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «📋 Новое дело» в беседе: подпись уведомления и строка дела —
 * «📋 Новое дело: <строка>.»; строки нет (вклада или дела нет) — «📋 Новое
 * дело.». Кнопка — ссылка «▶️ К задаче» из Def.
 */
export const NewCaseView = NotificationPresenter.for(
  NewCaseNotificationDef,
  ({ line }) =>
    line === undefined
      ? `${NewCaseNotificationDef.label}.`
      : `${NewCaseNotificationDef.label}: ${line}.`,
);
