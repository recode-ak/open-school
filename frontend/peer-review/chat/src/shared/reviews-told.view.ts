import { ReviewsToldNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { aboutStream } from './round-texts';

/** Кем автор приходится адресату. */
export const RELATIONS = {
  mentor: 'ментор',
  student: 'студент',
  classmate: 'одногруппник',
} as const;

/** «Новый отзыв»: одно сообщение на всех авторов; без имени — только роль. */
export const ReviewsToldView = NotificationPresenter.for(
  ReviewsToldNotificationDef,
  ({ streamTitle, authors }) => {
    const names = authors
      .map(({ name, relation }) =>
        name === undefined
          ? RELATIONS[relation]
          : `${name} — ${RELATIONS[relation]}`,
      )
      .join(', ');
    const about = aboutStream(streamTitle);
    return authors.length === 1
      ? `✍️ У тебя новый отзыв${about}. Автор: ${names}.`
      : `✍️ У тебя новые отзывы${about}. Авторы: ${names}.`;
  },
);
