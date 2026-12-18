import { ReturnDeclinedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «Просьба вернуться не принята» (SC-6 п. 2): поток (не прочитался — без
 * названия), причина как её ввёл ментор (экранирует транспорт), пути —
 * попроситься снова на карточке потока или в другой поток через курс.
 */
export const ReturnDeclinedView = NotificationPresenter.for(
  ReturnDeclinedNotificationDef,
  ({ streamTitle, reason }) =>
    [
      streamTitle === undefined
        ? '🚫 Ментор не принял просьбу вернуться в поток.'
        : `🚫 Ментор не принял просьбу вернуться в поток «${streamTitle}».`,
      `Причина: ${reason}`,
      'Попроситься снова можно на карточке потока; в другой поток — открой курс и выбери поток.',
    ].join('\n'),
);
