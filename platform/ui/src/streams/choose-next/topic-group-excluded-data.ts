import * as v from 'valibot';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import { MARKDOWN_STREAM_TITLE } from '../shared/stream-topic-data';

/**
 * Данные сообщения о выводе из группы после удаления темы потока (SC-12) —
 * одни у двух поводов: удаление темы (`topicGroupExcluded`) и выбор «Пока не
 * решил» после него (`topicGroupExcludedOnChoice`). Название потока
 * обязательно: без него сообщения нет; день завершения — по зоне получателя.
 */
export const TopicGroupExcludedData = v.object({
  streamTitle: StreamTitle,
  endedDay: v.optional(
    v.pipe(
      v.string(),
      v.regex(/^\d{4}-\d{2}-\d{2}$/),
      v.description(
        'День завершения потока по зоне получателя, ГГГГ-ММ-ДД; не прочитан — поля нет',
      ),
    ),
  ),
});

/** Поток примеров: название и день завершения. */
const EXAMPLE = {
  streamTitle: 'Fullstack JavaScript — осень',
  endedDay: '2026-12-01',
} as const;

/**
 * Примеры сообщения о выводе после удаления темы — общие для обоих поводов:
 * данные одни, `payload` у каждого повода свой (своё событие).
 */
export class TopicGroupExcludedExamples {
  private constructor() {}

  /** Три примера (`removed`, `long`, `markdown`) с payload повода. */
  static of<P>(payload: P) {
    return {
      removed: {
        label: 'Тема удалена',
        description:
          'Тема потока удалена, оснований остаться в группе нет: день завершения потока, кто остаётся в группе, путь назад — «Что дальше?» или запись на поток.',
        payload,
        data: { ...EXAMPLE },
      },
      long: {
        label: 'Длинное название',
        description:
          'Длинное название потока — проверка лимитов сообщения мессенджера.',
        payload,
        data: { ...EXAMPLE, streamTitle: LONG_STREAM_TITLE },
      },
      markdown: {
        label: 'Спецсимволы MarkdownV2',
        description:
          'Название потока со спецсимволами MarkdownV2 — проверка экранирования.',
        payload,
        data: { ...EXAMPLE, streamTitle: MARKDOWN_STREAM_TITLE },
      },
    };
  }
}

/** Идентификаторы payload примеров. */
export const TOPIC_EXCLUDED_IDS = {
  student: NOTICE_EXAMPLE_IDS.student,
  user: NOTICE_EXAMPLE_IDS.user,
  stream: NOTICE_EXAMPLE_IDS.stream,
  module: NOTICE_EXAMPLE_IDS.module,
} as const;
