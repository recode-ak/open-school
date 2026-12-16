import {
  type FateKind,
  ReviewCampaignAr,
  ReviewCampaignArDef,
  type ReviewCampaignState,
} from '@o-scl/domain/peer-review';
import { MemoryRepo } from 'dmg-core/testing';
import type { ReviewCampaignRepo } from './review-campaign.repo';

/**
 * Фейк порта `ReviewCampaignRepo` для тестов UC/ER: запись — память базы,
 * выборки — `where` по ключам снимка и вопросы Ar (`isFor`, `isExpired`), как
 * у `ReviewCampaignJsonRepo` (сверяет `RepoContract`, D-128). Тест вправе
 * присвоить ответ полем — присваивание заменяет реализованную выборку.
 */
export class ReviewCampaignRepoFake
  extends MemoryRepo<ReviewCampaignAr, ReviewCampaignState>
  implements ReviewCampaignRepo
{
  constructor() {
    super(ReviewCampaignArDef, ReviewCampaignAr.restore);
  }

  findById = async (uuid: string) => this.restored(uuid);
  findByIds = async (uuids: readonly string[]) =>
    uuids.flatMap((uuid) => this.where((s) => s.uuid === uuid));
  findBySubject = async (scopeId: string, subjectId: string) =>
    this.where((s) => s.scopeId === scopeId && s.subjectId === subjectId)[0];
  findByFate = async (scopeId: string, subjectId: string, fateKind: FateKind) =>
    this.where(() => true).find((ar) => ar.isFor(scopeId, subjectId, fateKind));
  findActiveBySubject = async (userId: string, at: number) =>
    this.where((s) => s.subjectId === userId).filter((ar) => !ar.isExpired(at));
  findActiveByMentor = async (userId: string, at: number) =>
    this.where((s) => s.payload.mentorId === userId).filter(
      (ar) => !ar.isExpired(at),
    );
  findExpiringAfter = async (since: number) =>
    this.where((s) => s.expiresAt > since);
}
