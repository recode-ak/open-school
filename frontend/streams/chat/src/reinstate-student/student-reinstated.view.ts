import { StudentReinstatedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { EnrolledButtonsText } from '../shared/enrolled-buttons-text';

/**
 * «Возвращён в поток» студенту: первой строкой — «ты снова в потоке», затем
 * кто вернул — по просьбе («ментор принял твою просьбу», SC-5 п. 4) или сам
 * («ментор вернул тебя»; название потока не прочиталось — без него), прогресс
 * сохранён (числа — из данных, домен их считал); ниже — строка на кнопку.
 */
export const StudentReinstatedView = NotificationPresenter.for(
  StudentReinstatedNotificationDef,
  ({ onRequest, streamTitle, progress, inviteUrl }) =>
    [
      `↩️ Ты снова в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`} — ${onRequest === true ? 'ментор принял твою просьбу' : 'ментор вернул тебя'}.`,
      progress === undefined
        ? undefined
        : `Прогресс сохранён: пройдено ${progress.completed} из ${progress.total} шагов.`,
    ]
      .filter((part) => part !== undefined)
      .join(' ') +
    `\n\n${EnrolledButtonsText.lines(StudentReinstatedNotificationDef, inviteUrl !== undefined, 'с того места, где остановился')}`,
);
