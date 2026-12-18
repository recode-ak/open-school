import {
  GROUP_EXCLUDED_TEXTS,
  GroupOutsiderExcludedNotificationDef,
} from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «Ты больше не в группе студентов школы» исключённому: общее правило группы,
 * без оценки человека, слово организатора («От организатора»; как ввёл, без
 * правки) — только если оно есть, и два пути назад: записаться на поток и
 * попроситься обратно кнопкой (ссылки нет — один путь). Кнопка «Школа» —
 * ссылка, её ставит код. Абзацы — через пустую строку.
 */
export const GroupOutsiderExcludedView = NotificationPresenter.for(
  GroupOutsiderExcludedNotificationDef,
  ({ note, requestUrl }) => {
    const way = GROUP_EXCLUDED_TEXTS.enrollBack;
    return [
      GROUP_EXCLUDED_TEXTS.title,
      'Организаторы сверяют группу по общему правилу: она — для студентов потоков школы, её менторов и организаторов.',
      ...(note === undefined ? [] : [`📝 От организатора: ${note}`]),
      requestUrl === undefined
        ? way
        : `${way} Хочешь вернуться без потока или считаешь, что это ошибка, — попросись обратно кнопкой ниже, организаторы увидят просьбу.`,
    ].join('\n\n');
  },
);
