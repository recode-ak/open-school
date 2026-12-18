import { StreamCompletedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { DayText } from '../shared/day-text';

/**
 * Личное «Поток завершён» выпускнику: заголовок, итог по дню удаления темы
 * (есть — благодарность, до какого дня тема и кто останется в группе
 * студентов после неё, SC-13; нет — «до пересмотра выпускников», как было) и
 * строка о пути к выбору без кнопки: «Что дальше?» — на карточке потока.
 * Исход и выбор приходят отдельным сообщением, приглашения здесь нет.
 */
export const StreamCompletedView = NotificationPresenter.for(
  StreamCompletedNotificationDef,
  ({ streamTitle, topicRemovalDay }) => {
    const outcome =
      topicRemovalDay === undefined
        ? `Поток «${streamTitle}» завершён. Темы потока в группе нет — в группе студентов ты останешься до пересмотра выпускников.`
        : `Поток «${streamTitle}» завершён — спасибо, что учился в нём. Тема потока останется до ${DayText.format(topicRemovalDay)}; потом в группе студентов останутся те, кто выбрал «Хочу учиться дальше» или «Хочу повторить», — остальных бот выведет, а вернуться можно с любым новым потоком.`;
    return [
      StreamCompletedNotificationDef.label,
      outcome,
      'Решить, что дальше, можно кнопкой «🤔 Что дальше?» на карточке потока.',
    ].join('\n\n');
  },
);
