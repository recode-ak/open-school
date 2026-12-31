import { ReviewSaid } from '@o-scl/domain/peer-review/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { type DomainError, ok, type Result } from 'dmg-core';
import type {
  ReviewAnswersRead,
  ReviewsAbout,
  ReviewsCount,
  ShownAnswer,
} from './review-card-feed.types';

/** Самая длинная страница polis: числу отзывов обычно хватает одной. */
const PAGE = 50;

/**
 * Лента отзывов из polis: закрытые круги, новые сверху, по одному отзыву на
 * карточку. Снятый автором отзыв в ленте остаётся, а в число не входит: он больше
 * не написан, но прежний текст виден всем. Полисы потоков обязательны: иначе на экран школы попало бы сказанное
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

  /**
   * Сколько отзывов стоит; чтение отказало — признак, а не ноль. `total` у polis
   * считает и снятые, поэтому идём по записям.
   */
  async count(): Promise<ReviewsCount> {
    if (this.isEmpty()) return { reviews: 0 };
    let reviews = 0;
    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const page: Awaited<ReturnType<typeof this.page>> = await this.page(
        offset,
        PAGE,
      );
      if (!page.ok) return { reviews: 0, reviewsSilent: true };
      reviews += page.value.items.filter(
        (answer) => ReviewSaid.of(answer).takenBackAt === undefined,
      ).length;
      offset = page.value.next;
    }
    return { reviews };
  }

  /** Спрашивать не о ком или негде: пустой список polis поймёт так же. */
  private isEmpty(): boolean {
    const { personIds, polisIds } = this.about;
    return personIds.length === 0 || polisIds.length === 0;
  }

  private async one(offset: number): Promise<Result<ShownAnswer, DomainError>> {
    const page = await this.page(offset, 1);
    if (!page.ok) return page;
    const { total } = page.value;
    const [answer] = page.value.items;
    return ok(
      answer === undefined
        ? { index: 0, total }
        : { answer, index: offset, total },
    );
  }

  private page(offset: number, limit: number) {
    const { personIds, polisIds, asCodes } = this.about;
    return this.read(ListPersonAnswersUcDef, {
      personIds: [...personIds],
      polisIds: [...polisIds],
      asCodes: [...asCodes],
      ...{ offset, limit },
    });
  }
}
