import { ReviewRevisedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RELATIONS } from './reviews-told.view';
import { aboutStream } from './round-texts';

/** «Отзыв изменён»: без имени — только роль автора. */
export const ReviewRevisedView = NotificationPresenter.for(
  ReviewRevisedNotificationDef,
  ({ streamTitle, name, relation }) => {
    const author =
      name === undefined
        ? RELATIONS[relation]
        : `${name} — ${RELATIONS[relation]}`;
    return `✏️ Отзыв о тебе изменён${aboutStream(streamTitle)}. Автор: ${author}. Прежний текст остался рядом.`;
  },
);
