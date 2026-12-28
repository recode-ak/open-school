import { GetModulePlaceUcDef } from '@o-scl/domain/course/contract';
import { GetStreamUcDef, StudentEvents } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { LONG_STREAM_TITLE, StreamTitle } from '../shared/inactivity-data';
import { NOTICE_EXAMPLE_IDS } from '../shared/notice-example-ids';
import {
  MARKDOWN_STREAM_TITLE,
  STREAM_TOPIC_EXAMPLE,
} from '../shared/stream-topic-data';
import { StreamNextScreenDef } from './stream-next.screen';

/** Payload примеров: по нему код уведомления строит переход к экрану (D-UI-183). */
const EXAMPLE_PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  moduleId: NOTICE_EXAMPLE_IDS.module,
  outcome: 'advanced',
};

/**
 * Итог по модулю студенту: один тип сообщения на три исхода. Текст
 * выбирается по `outcome` — исходу на момент события; `isLastModule` —
 * поздравление «Курс пройден» вместо приглашения решить, что дальше. Строка
 * об отзыве ментора — без обещания: ментор может написать, пока открыто окно
 * отзывов (`reviewWindowDays`). Ссылка ведёт в «Что дальше?» потока из
 * события: там выбор читает живое состояние. О потоке не ответил сервис —
 * сообщение без названия.
 */
export const StudyOutcomeNotificationDef = NotificationDef.define({
  name: 'studyOutcome',
  label: '🎓 Итог по модулю',
  description:
    'Студенту сообщают итог по модулю и ведут в «Что дальше?»: учиться дальше, повторить модуль или пока не решать. Строка — ментор может написать отзыв, пока открыто окно отзывов.',
  event: StudentEvents.completed,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef, GetModulePlaceUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    outcome: F.picklist(
      ['advanced', 'not_advanced', 'unfinished'],
      'Итог по модулю на момент события',
    ),
    isLastModule: v.optional(
      v.pipe(
        v.literal(true),
        v.description('Модуль последний в курсе: поздравление «Курс пройден»'),
      ),
    ),
    reviewWindowDays: F.int(
      'срок окна отзывов в днях — строка об отзыве ментора',
    ),
  }),
  links: () => [StreamNextScreenDef],
  examples: {
    advanced: {
      label: 'Модуль пройден',
      description:
        'Итог «пройден», в курсе есть следующий модуль: студент решает, что дальше.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'advanced',
        reviewWindowDays: 7,
      },
    },
    advancedLastModule: {
      label: 'Курс пройден',
      description:
        'Модуль последний в курсе: поздравление вместо приглашения решить.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'advanced',
        reviewWindowDays: 7,
        isLastModule: true,
      },
    },
    notAdvanced: {
      label: 'Пройден, но не освоен',
      description:
        'Итог «пройден, но не освоен»: единственный путь — «Хочу повторить».',
      payload: { ...EXAMPLE_PAYLOAD, outcome: 'not_advanced' },
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'not_advanced',
        reviewWindowDays: 7,
      },
    },
    unfinished: {
      label: 'Не пройден',
      description: 'Итог «не пройден»: единственный путь — «Хочу повторить».',
      payload: { ...EXAMPLE_PAYLOAD, outcome: 'unfinished' },
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'unfinished',
        reviewWindowDays: 7,
      },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока — проверка лимита сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: LONG_STREAM_TITLE,
        outcome: 'advanced',
        reviewWindowDays: 7,
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — экранирование.',
      payload: { ...EXAMPLE_PAYLOAD, outcome: 'unfinished' },
      data: {
        streamTitle: MARKDOWN_STREAM_TITLE,
        outcome: 'unfinished',
        reviewWindowDays: 7,
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description:
        'Сервис о потоке не ответил: сообщение уходит без названия, ссылка ведёт в этот поток.',
      payload: EXAMPLE_PAYLOAD,
      data: { outcome: 'advanced', reviewWindowDays: 7 },
    },
    noTitleLastModule: {
      label: 'Курс пройден, без названия потока',
      description:
        'Сервис о потоке не ответил, модуль последний в курсе: поздравление без названия.',
      payload: EXAMPLE_PAYLOAD,
      data: { outcome: 'advanced', reviewWindowDays: 7, isLastModule: true },
    },
  },
});
