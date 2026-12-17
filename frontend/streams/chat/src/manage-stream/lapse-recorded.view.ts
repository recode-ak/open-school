import { LapseRecordedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * Ментору — записано «перестал учиться»: кто, поток, сколько дней не было
 * занятий (простой не прочитан — без числа) и что предупреждения были;
 * вернуть в поток может он — на карточке студента. Имени нет — «Студент»,
 * названия — без него. Кнопка — ссылка на карточку студента.
 */
export const LapseRecordedView = NotificationPresenter.for(
  LapseRecordedNotificationDef,
  ({ studentName, streamTitle, days }) =>
    [
      `Записали «перестал учиться»: ${studentName ?? 'Студент'}${streamTitle === undefined ? '' : `, поток «${streamTitle}»`}.`,
      `${days === undefined ? 'Предупреждения были.' : `Занятий не было ${days} дн., предупреждения были.`} Вернуть в поток можешь ты — на карточке студента.`,
    ].join('\n'),
);
