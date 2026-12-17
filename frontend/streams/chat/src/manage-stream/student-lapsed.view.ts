import { StudentLapsedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * Студенту — записано «перестал учиться»: поток (название не прочиталось —
 * без него), прогресс сохранён и как вернуться — в этот поток через ментора,
 * в другой через курс. Кнопка — ссылка на карточку потока.
 */
export const StudentLapsedView = NotificationPresenter.for(
  StudentLapsedNotificationDef,
  ({ streamTitle }) =>
    [
      `Ты перестал учиться в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`}.`,
      'Прогресс сохранён. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.',
    ].join('\n'),
);
