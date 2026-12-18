import { PauseExcept } from '@o-scl/fe-app';
import {
  GROUP_LEAVE_LINE,
  RETURN_REQUEST_TEXTS,
  StudentLapsedNotificationDef,
} from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * Студенту — записано «перестал учиться»: поток (название не прочиталось —
 * без него), после паузы в простое — сколько не было занятий без неё,
 * прогресс сохранён (основания остаться в группе нет — и строка о группе) и
 * как вернуться — в этот поток просьбой, решит ментор, в другой через курс;
 * абзацем — строка о кнопке просьбы (SC-2). Кнопки — ссылки на подтверждение
 * просьбы и на карточку потока.
 */
export const StudentLapsedView = NotificationPresenter.for(
  StudentLapsedNotificationDef,
  ({ streamTitle, days, pauseLastDay, leavesGroup }) =>
    [
      [
        `Ты перестал учиться в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`}.`,
        // Строка дней — только после паузы: без неё «была пауза» не сказать (К-15).
        ...(days === undefined || pauseLastDay === undefined
          ? []
          : [PauseExcept.lapsedDays(days, pauseLastDay)]),
        leavesGroup === true
          ? `Прогресс сохранён. ${GROUP_LEAVE_LINE}`
          : 'Прогресс сохранён.',
        'Захочешь вернуться: в этот поток — попросись обратно, решит ментор; в другой — открой курс и выбери поток.',
      ].join('\n'),
      RETURN_REQUEST_TEXTS.offer,
    ].join('\n\n'),
);
