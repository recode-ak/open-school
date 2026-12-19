import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import {
  CampaignAuthorRoleSchema,
  CampaignContextSchema,
  StudentOutcomeSchema,
} from '../shared/campaign-fields';

/**
 * События агрегата `review-campaign`.
 *
 * `created` — кампания отзывов создана: реакция модуля открывает субъекту и
 * ментору скоупа дела окна в «Моих задачах». Payload несёт полные данные
 * (`mentorId`, `subjectOutcome`, конец окна `expiresAt` — срок дел);
 * заголовок потока UI берёт сам.
 *
 * `windowMissed` — окно закрылось сроком, а автор написал не всем адресатам:
 * дело автора закрыто «истекло» (`task.task.expired`), сообщение о закрытии
 * — ему одному (В4-A).
 */
export const ReviewCampaignEvents = EventDef.define(
  'peer-review.review-campaign',
  {
    created: {
      label: 'Кампания отзывов создана',
      description:
        'Открыто окно сбора отзывов о судьбе студента потока; потребитель — дела субъекту и ментору в «Моих задачах».',
      payload: v.object({
        campaignId: F.uuid('кампании отзывов'),
        context: CampaignContextSchema,
        scopeId: F.uuid('скоупа кампании'),
        subjectId: F.uuid('субъекта окна'),
        mentorId: F.uuid('ментора потока'),
        subjectOutcome: StudentOutcomeSchema,
        expiresAt: F.timestamp(
          'закрытия окна — срок дел окна в «Моих задачах»',
        ),
      }),
    },
    windowMissed: {
      label: 'Окно отзывов закрылось, отзыв не написан',
      description:
        'Окно отзывов закрылось сроком, а автор — субъект или ментор — написал не всем своим адресатам: сколько написал и из скольких. Одно событие на автора. Публикует реакция на закрытие его дела «истекло»; потребитель — сообщение о закрытии окна этому автору.',
      payload: v.object({
        campaignId: F.uuid('кампании отзывов'),
        userId: F.uuid('автора, который не написал'),
        role: CampaignAuthorRoleSchema,
        streamId: F.uuid('потока — скоупа окна'),
        subjectId: F.uuid('субъекта окна'),
        closedAt: F.timestamp('закрытия окна'),
        written: v.pipe(
          F.int('Сколько отзывов автор написал в окне'),
          v.minValue(0),
        ),
        total: v.pipe(F.int('Сколько у автора адресатов'), v.minValue(1)),
      }),
    },
  },
);
