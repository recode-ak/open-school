import { ReviewRevisedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RELATIONS } from './reviews-told.view';
import { aboutStream } from './round-texts';

/** «Отзыв изменён» или «Новый отзыв» после закрытия: без имени — только роль автора. */
export const ReviewRevisedView = NotificationPresenter.for(
  ReviewRevisedNotificationDef,
  ({ streamTitle, name, relation, isFirst }) => {
    const author =
      name === undefined
        ? RELATIONS[relation]
        : `${name} — ${RELATIONS[relation]}`;
    const about = `${aboutStream(streamTitle)}. Автор: ${author}.`;
    return isFirst
      ? `💬 Новый отзыв о тебе${about}`
      : `✏️ Изменён отзыв о тебе${about} Прежний текст остался рядом.`;
  },
);
