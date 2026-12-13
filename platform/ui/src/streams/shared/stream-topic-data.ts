import * as v from 'valibot';

/**
 * День удаления темы потока в зоне школы, `ГГГГ-ММ-ДД`: его называет домен
 * (`getStream`), представление только переформатирует в `ДД.ММ.ГГГГ`.
 */
export const TopicRemovalDay = v.pipe(
  v.string(),
  v.regex(/^\d{4}-\d{2}-\d{2}$/),
  v.description('День удаления темы потока, ГГГГ-ММ-ДД, по зоне школы'),
);

/**
 * Время старта потока по зоне школы с подписью зоны, `ЧЧ:ММ (UTC+5)`: его
 * считает код приветствия из момента старта `getStream` по зоне школы из
 * сборки кода — у уведомления в место зоны места нет.
 */
export const StartTime = v.pipe(
  v.string(),
  v.description('Время старта потока по зоне школы: ЧЧ:ММ (UTC+5)'),
);

/**
 * День старта потока в зоне школы, `ГГГГ-ММ-ДД` (считает код приветствия, как
 * `StartTime`): представление пишет `ДД.ММ.ГГГГ`.
 */
export const StartDay = v.pipe(
  v.string(),
  v.regex(/^\d{4}-\d{2}-\d{2}$/),
  v.description('День старта потока, ГГГГ-ММ-ДД, по зоне школы'),
);

/** Идентификаторы и значения примеров уведомлений темы потока: приветствие и завершение. */
export const STREAM_TOPIC_EXAMPLE = {
  streamId: 'e1a2b3c4-8888-4a5b-8c6d-7e8f90a1b208',
  streamTitle: 'Fullstack JavaScript — осень',
  topicRemovalDay: '2026-12-09',
  startDay: '2026-09-01',
  startTime: '19:00 (UTC+5)',
  venue: 'ул. Щукина, 5',
} as const;

/** Название потока со спецсимволами MarkdownV2 — проверка экранирования. */
export const MARKDOWN_STREAM_TITLE = 'JS_Core*осень [2026] (вечер)';
