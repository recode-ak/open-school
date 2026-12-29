import { PEER_REVIEW_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { QUESTIONNAIRE_TASK_KINDS } from '@o-scl/domain/questionnaire/contract';
import { STREAM_TASK_KINDS } from '@o-scl/domain/stream/contract';

/** Все виды, что школа сверяет с polis; уроков (`study.lesson`) здесь нет. */
export const MOVED_KINDS: readonly string[] = [
  ...Object.values(STREAM_TASK_KINDS),
  ...Object.values(QUESTIONNAIRE_TASK_KINDS),
  ...Object.values(PEER_REVIEW_TASK_KINDS),
];
