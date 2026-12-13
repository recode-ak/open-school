import { StudentReinstatedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { EnrolledButtonsText } from '../shared/enrolled-buttons-text';

/**
 * «Возвращён в поток» студенту: ментор вернул (название потока не
 * прочиталось — без него), прогресс сохранён (числа — из данных, домен их
 * считал); ниже — строка на кнопку.
 */
export const StudentReinstatedView = NotificationPresenter.for(
  StudentReinstatedNotificationDef,
  ({ streamTitle, progress, inviteUrl }) =>
    [
      `↩️ Ментор вернул тебя в поток${streamTitle === undefined ? '' : ` «${streamTitle}»`}.`,
      progress === undefined
        ? undefined
        : `Прогресс сохранён: пройдено ${progress.completed} из ${progress.total} шагов.`,
    ]
      .filter((part) => part !== undefined)
      .join(' ') +
    `\n\n${EnrolledButtonsText.lines(StudentReinstatedNotificationDef, inviteUrl !== undefined, 'с того места, где остановился')}`,
);
