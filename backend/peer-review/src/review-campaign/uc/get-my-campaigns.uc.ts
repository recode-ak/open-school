import {
  CampaignFactsDqs,
  GetMyCampaignsUcDef,
  type MyCampaignCard,
  type PeerReviewModuleDef,
  type ReviewCampaignAr,
} from '@o-scl/domain/peer-review';
import { type Caller, type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';

type Input = ParsedInputOf<typeof GetMyCampaignsUcDef>;

/**
 * Мои кампании: репозиторий добывает открытые окна, где вызывающий —
 * субъект или ментор (кампания — один раз), факты (роль, остаток, прогресс M/K) считает
 * `CampaignFactsDqs`. Пользователь — из субъекта вызова, часы — приложения.
 */
export class GetMyCampaignsUc extends UseCaseFromDef<
  typeof GetMyCampaignsUcDef,
  PeerReviewDeps,
  undefined,
  Identified
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(GetMyCampaignsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  /** Запрос ничего не пишет: выход — карточки открытых окон. */
  protected async execute(
    { filter }: Input,
    _: undefined,
    __: unknown,
    caller: Caller<Identified>,
  ) {
    const userId = this.subject(caller).uuid;
    const at = this.now();
    const { campaigns, reviews } = this.resolve;

    // Кампания, где пользователь и субъект, и ментор, — одна карточка: роль
    // одна (`authorRoleOf`), а ключ строки хаба — кампания.
    const own = new Map<string, ReviewCampaignAr>();
    for (const ar of [
      ...(await campaigns.findActiveBySubject(userId, at)),
      ...(await campaigns.findActiveByMentor(userId, at)),
    ]) {
      if (!own.has(ar.uuid)) own.set(ar.uuid, ar);
    }
    const selected = [...own.values()].filter(
      (ar) =>
        (!filter?.context || ar.view().context === filter.context) &&
        (!filter?.scopeId || ar.scopeId === filter.scopeId),
    );

    const cards: MyCampaignCard[] = [];
    for (const ar of selected) {
      const mine = await reviews.findByCampaignAndAuthor(ar.uuid, userId);
      const facts = new CampaignFactsDqs(ar, mine).myFacts(userId, at);
      if (!facts) continue;
      const { moduleOutcome, leftBy } = ar;
      cards.push({
        campaignId: ar.uuid,
        context: ar.view().context,
        scopeId: ar.scopeId,
        subjectId: ar.subjectId,
        expiresAt: ar.expiresAt,
        // Исход субъекта и как кончилась учёба — тексты хаба, окна и задач
        // отзывов по паре «роль — судьба»
        subjectOutcome: ar.subjectOutcome,
        ...(moduleOutcome === undefined ? {} : { moduleOutcome }),
        ...(leftBy === undefined ? {} : { leftBy }),
        ...facts,
      });
    }
    return ok(cards);
  }
}
