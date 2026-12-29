import type { CampaignAuthorRole } from './shared/campaign-fields';

/**
 * Что у автора окна с отзывами к его закрытию (`ReviewCampaignAr.missOf`):
 * роль, поток (скоуп) и субъект окна, момент закрытия, написано из скольких.
 */
export type WindowMiss = {
  readonly role: CampaignAuthorRole;
  readonly streamId: string;
  readonly subjectId: string;
  readonly closedAt: number;
  readonly written: number;
  readonly total: number;
};
