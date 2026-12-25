import type { FateKind, ReviewCampaignAr } from '@o-scl/domain/peer-review';
import type { Repository } from 'dmg-core/app';

/** Порт репозитория кампаний отзывов: принимает и возвращает Ar (API-03). */
export type ReviewCampaignRepo = Repository<ReviewCampaignAr> & {
  /** Кампания по UUID. */
  findById(uuid: string): Promise<ReviewCampaignAr | undefined>;

  /** Кампании по UUID в порядке входа; неизвестные пропускаются. */
  findByIds(uuids: readonly string[]): Promise<ReviewCampaignAr[]>;

  /** Первая кампания пары (скоуп, субъект); для идемпотентности по виду — `findByFate`. */
  findBySubject(
    scopeId: string,
    subjectId: string,
  ): Promise<ReviewCampaignAr | undefined>;

  /** Кампания по ключу (скоуп, субъект, вид судьбы) — основа правила `unique`. */
  findByFate(
    scopeId: string,
    subjectId: string,
    fateKind: FateKind,
  ): Promise<ReviewCampaignAr | undefined>;

  /** Кампании, где пользователь — субъект окна и окно открыто на момент `at`. */
  findActiveBySubject(userId: string, at: number): Promise<ReviewCampaignAr[]>;

  /** Кампании, где пользователь — ментор и окно открыто на момент `at`. */
  findActiveByMentor(userId: string, at: number): Promise<ReviewCampaignAr[]>;

  /**
   * Кампании, окно которых закрывается позже `since` (`expiresAt > since`):
   * живые и истёкшие после `since` — сверка задач отзывов.
   */
  findExpiringAfter(since: number): Promise<ReviewCampaignAr[]>;
};
