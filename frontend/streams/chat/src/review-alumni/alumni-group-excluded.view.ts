import {
  AlumniGroupExcludedNotificationDef,
  GROUP_EXCLUDED_TEXTS,
} from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { DayText } from '../shared/day-text';

/**
 * «Ты больше не в группе студентов школы» выпускнику после «Убрать» при
 * пересмотре (SC-11): организаторы сверяют группу — для кого она; поток и
 * день выпуска с благодарностью (О-3; дня нет — без даты, названия нет — без
 * этого предложения); пути назад — записаться на поток и попроситься обратно
 * кнопкой (ссылки нет — один путь). Кнопка «Школа» — ссылка, её ставит код.
 * Абзацы — через пустую строку.
 */
export const AlumniGroupExcludedView = NotificationPresenter.for(
  AlumniGroupExcludedNotificationDef,
  ({ streamTitle, graduatedDay, requestUrl }) => {
    const rule =
      'Организаторы время от времени сверяют группу: она — для тех, кто учится или собирается учиться дальше.';
    const way = GROUP_EXCLUDED_TEXTS.enrollBack;
    return [
      GROUP_EXCLUDED_TEXTS.title,
      streamTitle === undefined
        ? rule
        : `${rule} Поток «${streamTitle}» ты окончил${graduatedDay === undefined ? '' : ` ${DayText.format(graduatedDay)}`} — спасибо, что учился в нём.`,
      requestUrl === undefined
        ? way
        : `${way} Хочешь вернуться без потока — попросись обратно кнопкой ниже, организаторы увидят просьбу.`,
    ].join('\n\n');
  },
);
