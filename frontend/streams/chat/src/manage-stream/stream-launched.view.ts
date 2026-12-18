import { StreamLaunchedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { EnrolledButtonsText } from '../shared/enrolled-buttons-text';

/**
 * «Поток начался» студенту: какой поток и что первый шаг уже ждёт; ниже —
 * строка на кнопку «🎓 Начать учёбу» (подпись — из Def), кнопки группы нет.
 */
export const StreamLaunchedView = NotificationPresenter.for(
  StreamLaunchedNotificationDef,
  ({ streamTitle }) =>
    `🚀 Поток «${streamTitle}» начался — первый шаг уже ждёт тебя.\n\n${EnrolledButtonsText.lines(StreamLaunchedNotificationDef, false, EnrolledButtonsText.FIRST_STEP)}`,
);
