import { StudentLapsedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { PauseExcept } from '../shared/pause-except';

/**
 * Студенту — записано «перестал учиться»: поток (название не прочиталось —
 * без него), после паузы в простое — сколько не было занятий без неё,
 * прогресс сохранён и как вернуться — в этот поток через ментора,
 * в другой через курс. Кнопка — ссылка на карточку потока.
 */
export const StudentLapsedView = NotificationPresenter.for(
  StudentLapsedNotificationDef,
  ({ streamTitle, days, pauseLastDay }) =>
    [
      `Ты перестал учиться в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`}.`,
      // Строка дней — только после паузы: без неё «была пауза» не сказать (К-15).
      ...(days === undefined || pauseLastDay === undefined
        ? []
        : [PauseExcept.lapsedDays(days, pauseLastDay)]),
      'Прогресс сохранён. Захочешь вернуться: в этот поток — напиши ментору, в другой — открой курс и выбери поток.',
    ].join('\n'),
);
