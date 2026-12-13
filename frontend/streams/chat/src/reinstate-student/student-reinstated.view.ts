import { StudentReinstatedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { EnrolledButtonsText } from '../shared/enrolled-buttons-text';

/**
 * «Возвращён в поток» студенту: первой строкой — «ты снова в потоке», затем
 * кто вернул (название потока не прочиталось — без него), прогресс сохранён (числа — из данных, домен их
 * считал); ниже — строка на кнопку.
 */
export const StudentReinstatedView = NotificationPresenter.for(
  StudentReinstatedNotificationDef,
  ({ streamTitle, progress, inviteUrl }) =>
    [
      `↩️ Ты снова в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`} — ментор вернул тебя.`,
      progress === undefined
        ? undefined
        : `Прогресс сохранён: пройдено ${progress.completed} из ${progress.total} шагов.`,
    ]
      .filter((part) => part !== undefined)
      .join(' ') +
    `\n\n${EnrolledButtonsText.lines(StudentReinstatedNotificationDef, inviteUrl !== undefined, 'с того места, где остановился')}`,
);
