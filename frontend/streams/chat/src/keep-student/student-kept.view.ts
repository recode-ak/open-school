import { StudentKeptNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «Ментор оставил тебя» студенту: в каком потоке (название не прочиталось —
 * без него) и «если что-то мешает — скажи ему»; кнопка «▶️ К учёбе» — ссылка
 * уведомления.
 */
export const StudentKeptView = NotificationPresenter.for(
  StudentKeptNotificationDef,
  ({ streamTitle }) =>
    `🤝 Ментор оставил тебя в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`}.\nЕсли что-то мешает учиться — скажи ему.`,
);
