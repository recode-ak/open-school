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
  previousOutcome: 'not_advanced',
};

/** Итог по модулю: значения события `outcomeChanged`. */
const outcomeField = (about: string) =>
  F.picklist(['advanced', 'not_advanced', 'unfinished'], about);

/**
 * Итог по модулю пересмотрен: студенту сообщают, каким итог был и каким стал,
 * что новый итог для него значит и что можно сделать. Событие — смена уже
 * поставленного итога (`outcomeChanged`): первая постановка и повтор того же
 * итога событий не дают. Ссылка, как у первого сообщения об итоге, ведёт в
 * «Что дальше?» потока из события. О потоке не ответил сервис — сообщение без
 * названия.
 */
export const StudyOutcomeChangedNotificationDef = NotificationDef.define({
  name: 'studyOutcomeChanged',
  label: '🎓 Итог по модулю изменён',
  description:
    'Студенту сообщают, что ментор пересмотрел итог по модулю: каким итог был и каким стал, что новый итог значит и что можно сделать; из сообщения можно перейти в «Что дальше?».',
  event: StudentEvents.outcomeChanged,
  recipients: { from: 'payload', fields: ['userId'] },
  reads: [GetStreamUcDef],
  data: v.object({
    streamTitle: v.optional(StreamTitle),
    outcome: outcomeField('Новый итог по модулю на момент события'),
    previousOutcome: outcomeField('Прежний итог по модулю, до пересмотра'),
  }),
  links: () => [StreamNextScreenDef],
  examples: {
    advanced: {
      label: 'Теперь пройден',
      description: 'Итог изменён с «пройден, но не освоен» на «пройден».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'advanced',
        previousOutcome: 'not_advanced',
      },
    },
    notAdvanced: {
      label: 'Теперь пройден, но не освоен',
      description: 'Итог изменён с «пройден» на «пройден, но не освоен».',
      payload: {
        ...EXAMPLE_PAYLOAD,
        outcome: 'not_advanced',
        previousOutcome: 'advanced',
      },
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'not_advanced',
        previousOutcome: 'advanced',
      },
    },
    unfinished: {
      label: 'Теперь не пройден',
      description: 'Итог изменён с «пройден» на «не пройден».',
      payload: {
        ...EXAMPLE_PAYLOAD,
        outcome: 'unfinished',
        previousOutcome: 'advanced',
      },
      data: {
        streamTitle: STREAM_TOPIC_EXAMPLE.streamTitle,
        outcome: 'unfinished',
        previousOutcome: 'advanced',
      },
    },
    long: {
      label: 'Длинное название',
      description:
        'Длинное название потока — проверка лимита сообщения мессенджера.',
      payload: {
        ...EXAMPLE_PAYLOAD,
        outcome: 'not_advanced',
        previousOutcome: 'unfinished',
      },
      data: {
        streamTitle: LONG_STREAM_TITLE,
        outcome: 'not_advanced',
        previousOutcome: 'unfinished',
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Название потока со спецсимволами MarkdownV2 — экранирование.',
      payload: {
        ...EXAMPLE_PAYLOAD,
        outcome: 'unfinished',
        previousOutcome: 'not_advanced',
      },
      data: {
        streamTitle: MARKDOWN_STREAM_TITLE,
        outcome: 'unfinished',
        previousOutcome: 'not_advanced',
      },
    },
    noTitle: {
      label: 'Без названия потока',
      description:
        'Сервис о потоке не ответил: сообщение уходит без названия, ссылка ведёт в этот поток.',
      payload: EXAMPLE_PAYLOAD,
      data: { outcome: 'advanced', previousOutcome: 'not_advanced' },
    },
  },
});
