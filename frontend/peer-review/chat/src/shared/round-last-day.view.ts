import { RoundLastDayNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/** «Остался один день»: поток и срок — строкой ниже. */
export const RoundLastDayView = NotificationPresenter.for(
  RoundLastDayNotificationDef,
  ({ streamTitle, until }) =>
    `⏳ Остался один день до закрытия окна отзывов.\n${
      streamTitle === undefined
        ? `📅 До ${until}.`
        : `📚 Поток «${streamTitle}», до ${until}.`
    }`,
);
