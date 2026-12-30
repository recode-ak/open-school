import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { type DomainError, ok, type Result } from 'dmg-core';
import type {
  ReviewAnswersRead,
  ReviewsAbout,
  ReviewsCount,
  ShownAnswer,
} from './review-card-feed.types';

/**
 * Лента отзывов из polis: закрытые круги, новые сверху, по одному отзыву на
 * карточку. Полисы потоков обязательны: иначе на экран школы попало бы сказанное
 * в чужих полисах.
 *
 * @see ./review-card-feed.test.ts
 */
export class ReviewCardFeed {
  constructor(
    private readonly read: ReviewAnswersRead,
    private readonly about: ReviewsAbout,
  ) {}

  /** Отзыв по номеру; номер за концом — последний, вторым чтением. */
  async at(page: number): Promise<Result<ShownAnswer, DomainError>> {
    if (this.isEmpty()) return ok({ index: 0, total: 0 });
    const shown = await this.one(page);
    if (!shown.ok || shown.value.answer !== undefined) return shown;
    const { total } = shown.value;
    return total > 0 && page >= total ? this.one(total - 1) : shown;
  }

  /** Сколько отзывов; чтение отказало — признак, а не ноль. */
  async count(): Promise<ReviewsCount> {
    if (this.isEmpty()) return { reviews: 0 };
    const shown = await this.one(0);
    return shown.ok
      ? { reviews: shown.value.total }
      : { reviews: 0, reviewsSilent: true };
  }

  /** Спрашивать не о ком или негде: пустой список polis поймёт так же. */
  private isEmpty(): boolean {
    const { personIds, polisIds } = this.about;
    return personIds.length === 0 || polisIds.length === 0;
  }

  private async one(offset: number): Promise<Result<ShownAnswer, DomainError>> {
    const { personIds, polisIds, asCodes } = this.about;
    const page = await this.read(ListPersonAnswersUcDef, {
      personIds: [...personIds],
      polisIds: [...polisIds],
      asCodes: [...asCodes],
      ...{ offset, limit: 1 },
    });
    if (!page.ok) return page;
    const { total } = page.value;
    const [answer] = page.value.items;
    return ok(
      answer === undefined
        ? { index: 0, total }
        : { answer, index: offset, total },
    );
  }
}
