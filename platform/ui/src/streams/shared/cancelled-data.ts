import {
  BEGUN_ACTIONS,
  STREAM_BEGUN_ACTIONS,
} from '@o-scl/domain/stream/contract';
import * as v from 'valibot';
import { ENROLLMENT_REQUEST_EXAMPLE } from './enrollment-request-data';
import { StreamTitle } from './inactivity-data';
import { NOTICE_EXAMPLE_IDS } from './notice-example-ids';

const CANCELLED_ACTIONS = [...STREAM_BEGUN_ACTIONS, ...BEGUN_ACTIONS] as const;

/** Действие, которое polis снял: по нему представление выбирает слова. */
export type CancelledAction = (typeof CANCELLED_ACTIONS)[number];

/** Данные «Не получилось: …»: у потока и у записи студента они одни. */
export const CancelledNoticeData = v.object({
  action: v.pipe(
    v.picklist(CANCELLED_ACTIONS),
    v.description('Что нажал получатель'),
  ),
  streamTitle: StreamTitle,
  reason: v.pipe(
    v.string(),
    v.description('Почему не получилось — словами для человека'),
  ),
});

export type CancelledNotice = v.InferOutput<typeof CancelledNoticeData>;

/** Общее примеров: кто нажал, поток и причина. */
export const CANCELLED_EXAMPLE = {
  payload: {
    streamId: NOTICE_EXAMPLE_IDS.stream,
    by: NOTICE_EXAMPLE_IDS.user,
  },
  data: {
    streamTitle: ENROLLMENT_REQUEST_EXAMPLE.streamTitle,
    reason: 'Набор закрыт',
  },
} as const;
