import { EnrollmentDeclinedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «Заявка отклонена» студенту: ментор, поток и причина как её ввёл ментор
 * (без правки; экранирует транспорт). Заявку можно подать снова — по ссылке на
 * экран записи. Название потока не получено — «твою заявку в поток».
 */
export const EnrollmentDeclinedView = NotificationPresenter.for(
  EnrollmentDeclinedNotificationDef,
  ({ streamTitle, reason }) =>
    [
      streamTitle === undefined
        ? '🚫 Ментор отклонил твою заявку в поток.'
        : `🚫 Ментор отклонил заявку в поток «${streamTitle}».`,
      `Причина: ${reason}`,
      'Можно подать заявку снова — по кнопке.',
      'Вопросы по записи — на экране записи.',
    ].join('\n'),
);
