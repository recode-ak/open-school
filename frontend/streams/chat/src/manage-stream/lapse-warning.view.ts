import { LapseWarningNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * Предупреждение студенту: сколько дней он не занимается в потоке (название
 * не прочиталось — без него), что через 2 дня узнает ментор, а ещё через 2 —
 * запишем «перестал учиться», и что вернуться можно и потом. Кнопки
 * «▶️ К учёбе» и «🚪 Покинуть учёбу» — ссылки уведомления.
 */
export const LapseWarningView = NotificationPresenter.for(
  LapseWarningNotificationDef,
  ({ streamTitle, days }) =>
    [
      `Ты не занимаешься в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`} ${days} дн.`,
      'Через 2 дня ментор получит уведомление, а ещё через 2 дня мы запишем, что ты перестал учиться. Это не приговор: вернуться можно и потом.',
    ].join('\n'),
);
