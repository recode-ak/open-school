import { ModuleOutcomeWords } from '@o-scl/fe-app';
import { StudyOutcomeNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/** Заголовок и поздравление последнего модуля: приглашать решить некуда. */
const LAST_MODULE = {
  label: '🎉 Курс пройден',
  body: (inStream: string): string =>
    `Ты прошёл всю программу курса${inStream}. Поздравляем!`,
};

/**
 * Текст итога по исходу; `inStream` — « в потоке «…»», а без названия пусто.
 * Исход зафиксирован на момент события.
 */
const TEXTS = {
  advanced: (inStream: string): string =>
    `Модуль${inStream} ${ModuleOutcomeWords.of('advanced')}. Реши, что дальше: учиться дальше или повторить.`,
  not_advanced: (inStream: string): string =>
    `Модуль${inStream} ${ModuleOutcomeWords.of('not_advanced')}. Повторить его можно кнопкой «🤔 Что дальше?»: выбери «Хочу повторить».`,
  unfinished: (inStream: string): string =>
    `Модуль${inStream} ${ModuleOutcomeWords.of('unfinished')}. Начать заново можно кнопкой «🤔 Что дальше?»: выбери «Хочу повторить».`,
};

/** Строка об отзыве ментора — без обещания: ментор может и не написать. */
const reviewLine = (days: number): string =>
  `✍️ Ментор может написать отзыв о твоей учёбе — окно отзывов открыто ${days} дн. Если напишет, придёт сообщение, а отзыв будет в «Отзывах потока» на карточке потока.`;

/**
 * «🎓 Итог по модулю» студенту: один тип сообщения на три исхода, текст — по
 * `outcome` события. «Дальше» предлагает только итог «пройден»; у остальных
 * единственный путь — «Хочу повторить». Последний модуль курса поздравляет
 * вместо приглашения решить. После текста — абзац об отзыве ментора (и у
 * «Курс пройден»). Название потока не получено — фразы без него. Кнопка
 * «🤔 Что дальше?» — ссылка кода, не текст.
 */
export const StudyOutcomeView = NotificationPresenter.for(
  StudyOutcomeNotificationDef,
  (data) => {
    const { streamTitle } = data;
    const inStream =
      streamTitle === undefined ? '' : ` в потоке «${streamTitle}»`;
    const lastModule =
      data.outcome === 'advanced' && data.isLastModule === true;
    const label = lastModule
      ? LAST_MODULE.label
      : StudyOutcomeNotificationDef.label;
    const body = lastModule
      ? LAST_MODULE.body(inStream)
      : TEXTS[data.outcome](inStream);
    return [label, body, reviewLine(data.reviewWindowDays)].join('\n\n');
  },
);
