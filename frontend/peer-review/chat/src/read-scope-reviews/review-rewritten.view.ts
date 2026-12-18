import { ReviewRewrittenNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { RELATION_LABELS } from '../shared/review-texts';

/** «Отзыв переписан» адресату: автор и роль; без имени — только роль. */
export const ReviewRewrittenView = NotificationPresenter.for(
  ReviewRewrittenNotificationDef,
  ({ name, relation }) =>
    `✏️ Отзыв о тебе переписан — автор ${name === undefined ? '' : `${name}, `}${RELATION_LABELS[relation]}.`,
);
