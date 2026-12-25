import { NewCaseNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «📋 Новая задача» в беседе: подпись уведомления и строка задачи —
 * «📋 Новая задача: <строка>.» — точка одна, даже если строка кончается датой
 * с точкой сокращения («23 дек.»); строки нет (вклада или задачи нет) —
 * «📋 Новая задача.». Кнопка — ссылка «▶️ К задаче» из Def.
 */
export const NewCaseView = NotificationPresenter.for(
  NewCaseNotificationDef,
  ({ line }) =>
    line === undefined
      ? `${NewCaseNotificationDef.label}.`
      : `${NewCaseNotificationDef.label}: ${line.endsWith('.') ? line : `${line}.`}`,
);
