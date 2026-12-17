import { LapseWarningNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { PauseExcept } from '../shared/pause-except';

/**
 * Предупреждение студенту: сколько дней он не занимается в потоке (название
 * не прочиталось — без него; после паузы в простое — «не считая паузы по …»),
 * что через 2 дня узнает ментор, а ещё через 2 —
 * запишем «перестал учиться», и отдельным абзацем — что продолжить можно в
 * новом потоке. Кнопки
 * «▶️ К учёбе» и «🚪 Покинуть учёбу» — ссылки уведомления.
 */
export const LapseWarningView = NotificationPresenter.for(
  LapseWarningNotificationDef,
  ({ streamTitle, days, pauseLastDay }) =>
    [
      `Ты не занимаешься в потоке${streamTitle === undefined ? '' : ` «${streamTitle}»`} ${days} дн.${PauseExcept.suffix(pauseLastDay)}`,
      'Через 2 дня ментор получит уведомление, а ещё через 2 дня мы запишем, что ты перестал учиться.',
      '',
      'Это не приговор: в будущем ты можешь продолжить обучение в новом потоке.',
    ].join('\n'),
);
