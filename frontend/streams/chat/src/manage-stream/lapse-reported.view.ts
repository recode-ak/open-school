import { IDLE_MENTOR_ADVICE, LapseReportedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { PauseExcept } from '../shared/pause-except';

/**
 * Предупреждение ментору: кто и сколько дней не занимается в потоке, что
 * студенту было уведомление и через 2 дня запишем «перестал учиться»; совет
 * связаться (D-OS-20); была пауза в простое — «не считая паузы по …» внутри
 * фразы. Имени нет — «Студент», названия — без него. Кнопка
 * «👤 Профиль» — ссылка уведомления.
 */
export const LapseReportedView = NotificationPresenter.for(
  LapseReportedNotificationDef,
  ({ studentName, streamTitle, days, pauseLastDay }) =>
    [
      `${studentName ?? 'Студент'} не занимается в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`} ${days} дн.${PauseExcept.inner(pauseLastDay)}; студенту было уведомление.`,
      `Через 2 дня запишем «перестал учиться». ${IDLE_MENTOR_ADVICE}`,
    ].join('\n'),
);
