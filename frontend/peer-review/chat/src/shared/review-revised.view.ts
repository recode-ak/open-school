import { ReviewRevisedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RELATIONS } from './reviews-told.view';
import { streamLine } from './round-texts';

/** Отзыв отредактирован или написан после закрытия; без имени — только роль автора. */
export const ReviewRevisedView = NotificationPresenter.for(
  ReviewRevisedNotificationDef,
  ({ streamTitle, name, relation, isFirst }) => {
    const author =
      name === undefined
        ? RELATIONS[relation]
        : `${name} — ${RELATIONS[relation]}`;
    const what = isFirst
      ? '💬 Новый отзыв о тебе.'
      : '✏️ Отзыв о тебе отредактирован.';
    return `${what} Автор: ${author}.${streamLine(streamTitle)}`;
  },
);
