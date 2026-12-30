import { REVIEW_ROUND_TASK_KINDS } from '@o-scl/domain/peer-review/contract';
import { PlugDef } from 'dmg-ui';
import { ROUND_TASK_CARD } from './round-ended-task.plug';

/** Окно отзывов в «На мне», когда студент ушёл; вернулся — дела нет. */
export const RoundLeftTaskPlugDef = PlugDef.define({
  name: 'roundLeftTask',
  label: 'Отзывы: уход из потока',
  description:
    'Задача «На мне»: студент ушёл из потока, окно отзывов открыто — написать и нажать «Готово».',
  key: REVIEW_ROUND_TASK_KINDS.left,
  ...ROUND_TASK_CARD,
});
