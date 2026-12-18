import { ReviewReceivedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RELATION_LABELS } from '../shared/review-texts';

/** «Новый отзыв» адресату: автор и роль; без имени — только роль. */
export const ReviewReceivedView = NotificationPresenter.for(
  ReviewReceivedNotificationDef,
  ({ name, relation }) =>
    name === undefined
      ? `✍️ У тебя новый отзыв — его написал ${RELATION_LABELS[relation]}.`
      : `✍️ У тебя новый отзыв — автор ${name}, ${RELATION_LABELS[relation]}.`,
);
