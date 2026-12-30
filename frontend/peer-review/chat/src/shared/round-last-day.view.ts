import { RoundLastDayNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { aboutStream } from './round-texts';

/** «Остались сутки»: написать или нажать «Готово». */
export const RoundLastDayView = NotificationPresenter.for(
  RoundLastDayNotificationDef,
  ({ streamTitle, until, written }) =>
    `⏳ Остались сутки: окно отзывов${aboutStream(streamTitle)} закроется: ${until}. ${
      written
        ? 'Отзыв написан, но не отправлен: нажми «Готово».'
        : 'Отзыв ещё не написан.'
    }`,
);
