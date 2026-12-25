import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import {
  CampaignContextSchema,
  StudentOutcomeSchema,
} from '../shared/campaign-fields';

/**
 * События агрегата `review-campaign`.
 *
 * `created` — кампания отзывов создана: реакция модуля открывает субъекту и
 * ментору скоупа задачи окна в «Моих задачах». Payload несёт полные данные
 * (`mentorId`, `subjectOutcome`, конец окна `expiresAt` — срок задач);
 * заголовок потока UI берёт сам.
 */
export const ReviewCampaignEvents = EventDef.define(
  'peer-review.review-campaign',
  {
    created: {
      label: 'Кампания отзывов создана',
      description:
        'Открыто окно сбора отзывов о судьбе студента потока; потребитель — задачи субъекту и ментору в «Моих задачах».',
      payload: v.object({
        campaignId: F.uuid('кампании отзывов'),
        context: CampaignContextSchema,
        scopeId: F.uuid('скоупа кампании'),
        subjectId: F.uuid('субъекта окна'),
        mentorId: F.uuid('ментора потока'),
        subjectOutcome: StudentOutcomeSchema,
        expiresAt: F.timestamp(
          'закрытия окна — срок задач окна в «Моих задачах»',
        ),
      }),
    },
  },
);
