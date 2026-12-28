import { NewCaseNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { SILENT_TASK } from './silent-task';

/**
 * «📋 Новая задача» в беседе: подпись уведомления и строка задачи —
 * «📋 Новая задача: <строка>.» — точка одна, даже если строка кончается датой
 * с точкой сокращения («23 дек.»); строки нет (вклада или задачи нет) —
 * «📋 Новая задача.», не ответил сервис — ещё и `SILENT_TASK` под ней. Кнопка — ссылка «▶️ К задаче» из Def.
 */
export const NewCaseView = NotificationPresenter.for(
  NewCaseNotificationDef,
  ({ line, silent }) => {
    const { label } = NewCaseNotificationDef;
    if (silent) return `${label}.\n${SILENT_TASK}`;
    if (line === undefined) return `${label}.`;
    return `${label}: ${line.endsWith('.') ? line : `${line}.`}`;
  },
);
