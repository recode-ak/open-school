import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import {
  CampaignContextSchema,
  StudentOutcomeSchema,
} from '../../shared/campaign-fields';
import { ReviewCampaignArDef } from '../review-campaign.ar';

/**
 * Повод отзывов — кампании по их id из снимков отзывов: контекст, субъект,
 * его исход, ментор потока и момент итога (открытие кампании). Видят те же, кто видит отзывы (`allowAll`,
 * как `listScopeReviews`); неизвестный id пропускается.
 */
export const GetReviewOccasionsUcDef = UseCaseDef.define({
  name: 'getReviewOccasions',
  label: 'Поводы отзывов',
  description:
    'Кампании отзывов по id: контекст, субъект, исход, ментор и момент итога — повод в карточке отзыва.',
  type: 'query',
  aggregate: ReviewCampaignArDef,
  callers: ['user'],
  policy: allowAll,
  input: v.object({
    campaignIds: v.pipe(
      v.array(F.uuid('кампании')),
      v.description('Кампании отзывов, повод которых нужен'),
    ),
  }),
  output: v.object({
    occasions: v.pipe(
      v.array(
        v.object({
          campaignId: F.uuid('кампании'),
          context: CampaignContextSchema,
          scopeId: F.uuid('скоупа кампании'),
          subjectId: F.uuid('субъекта — студента, чей итог открыл окно'),
          subjectOutcome: StudentOutcomeSchema,
          mentorId: F.uuid('ментора потока кампании'),
          openedAt: F.timestamp('открытия кампании — итога субъекта'),
        }),
      ),
      v.description('Поводы найденных кампаний в порядке входа'),
    ),
  }),
  errors: [],
});

/** Поводы отзывов — для UI. */
export type ReviewOccasions = OutputOf<typeof GetReviewOccasionsUcDef>;
