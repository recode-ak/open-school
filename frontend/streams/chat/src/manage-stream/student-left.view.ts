import { StudentLeftNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { InactivityTexts } from './inactivity-texts';

/**
 * «Студент покинул учёбу» ментору: имя ушедшего и поток. Имени нет —
 * «Студент». Кнопок нет — ссылка ведёт на карточку потока.
 */
export const StudentLeftView = NotificationPresenter.for(
  StudentLeftNotificationDef,
  ({ studentName, streamTitle }) =>
    `🚪 ${InactivityTexts.student(studentName)} покинул учёбу в потоке «${streamTitle}».`,
);
