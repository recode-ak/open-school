import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ReviewCampaignErrors } from '../../review-campaign/review-campaign.errors';
import { ReviewArDef } from '../review.ar';
import { ReviewErrors } from '../review.errors';
import { ReviewEvents } from '../review.events';
import { ReviewPolicy } from '../review.policy';
import { ReviewRules } from '../review.rules';
import { ReviewState } from '../review.state';

/**
 * Написать или перезаписать отзыв. Автор — вызывающий (`authorId` не во
 * входе). Право (автор окна) проверяется раньше правил: посторонний при
 * закрытом окне получит `ACCESS_DENIED`. Правила: окно → адресат. Длина
 * текста — схемой входа (поле state), раньше права и правил: вне пределов —
 * `INPUT_VALIDATION`. Первая запись пары создаёт отзыв и событие, повтор —
 * перезаписывает текст: другой текст — событие `rewritten`, тот же — без события.
 */
export const CreateReviewUcDef = UseCaseDef.define({
  name: 'createReview',
  label: 'Написать отзыв',
  description:
    'Записывает отзыв автора окна об адресате; повтор той же пары перезаписывает текст. Написано всем — задача автора сначала закрывается в polis: он молчит — отзыв не записан.',
  type: 'command',
  aggregate: ReviewArDef,
  callers: ['user'],
  visible: true,
  policy: ReviewPolicy.rules.isCampaignAuthor,
  rules: [ReviewRules.rules.windowOpen, ReviewRules.rules.recipientAllowed],
  input: v.object({
    campaignId: F.uuid('кампании отзывов'),
    recipientId: F.uuid('адресата отзыва'),
    text: ReviewState.entries.text,
  }),
  output: v.object({
    reviewId: F.uuid('отзыва'),
    campaignId: F.uuid('кампании отзывов'),
    recipientId: F.uuid('адресата отзыва'),
  }),
  calls: [CloseAppTaskUcDef],
  emits: [ReviewEvents.created, ReviewEvents.rewritten],
  errors: [
    ReviewCampaignErrors.NOT_FOUND,
    ReviewErrors.WINDOW_CLOSED,
    ReviewErrors.RECIPIENT_NOT_ALLOWED,
  ],
});
