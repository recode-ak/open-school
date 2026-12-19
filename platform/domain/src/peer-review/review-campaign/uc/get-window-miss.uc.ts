import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { CampaignAuthorRoleSchema } from '../../shared/campaign-fields';
import { ReviewCampaignArDef } from '../review-campaign.ar';
import { ReviewCampaignErrors } from '../review-campaign.errors';
import { ReviewCampaignPolicy } from '../review-campaign.policy';

const count = (label: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(label));

/**
 * Что у автора окна с отзывами к закрытию — данные сообщения о закрытом окне
 * (SC-6, шаг 3): роль, поток и субъект окна, момент закрытия, сколько
 * написано из скольких (`ReviewCampaignAr.missOf`). Читает автор окна —
 * получатель сообщения (`isWindowAuthor`).
 */
export const GetWindowMissUcDef = UseCaseDef.define({
  name: 'getWindowMiss',
  label: 'Мои отзывы в окне к закрытию',
  description:
    'Роль автора в окне отзывов, поток и субъект окна, момент закрытия и сколько отзывов написано из положенных; видит автор окна.',
  type: 'query',
  aggregate: ReviewCampaignArDef,
  callers: ['user'],
  visible: true,
  policy: ReviewCampaignPolicy.rules.isWindowAuthor,
  input: v.object({ campaignId: F.uuid('кампании') }),
  output: v.object({
    role: CampaignAuthorRoleSchema,
    streamId: F.uuid('потока — скоупа окна'),
    subjectId: F.uuid('субъекта окна'),
    closedAt: F.timestamp('закрытия окна'),
    written: count('Сколько отзывов автор написал в окне'),
    total: count('Сколько у автора адресатов'),
  }),
  errors: [ReviewCampaignErrors.NOT_FOUND],
});
