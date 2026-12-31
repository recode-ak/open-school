import { ReviewSaid } from '@o-scl/domain/peer-review/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import { type DomainError, ok, type Result } from 'dmg-core';
import type { PersonAnswer } from './review-card-answer.types';
import type {
  ReviewAnswersRead,
  ReviewsAbout,
  ReviewsCount,
  ReviewsPage,
  ShownAnswer,
} from './review-card-feed.types';

/** Самая длинная страница polis: обычно хватает одной. */
const PAGE = 50;
/** Отзывов нет. */
const EMPTY: ShownAnswer = { index: 0, total: 0 };

/**
 * Лента отзывов из polis: закрытые круги, новые сверху, по одному отзыву на
 * карточку. Персональный ответ — не отзыв, а отзыв, снятый мимо школы, для неё не
 * стоит: в ленте их нет, и пустого экрана на их месте тоже. Полисы потоков
 * обязательны: иначе на экран школы попало бы сказанное в чужих полисах.
 *
 * @see ./review-card-feed.test.ts
 */
export class ReviewCardFeed {
  constructor(
    private readonly read: ReviewAnswersRead,
    private readonly about: ReviewsAbout,
  ) {}

  /**
   * Отзыв по номеру; номер за концом — последний. Читаем страницами с начала до
   * нужного: снятый узнаётся только по записи. Дальше не читаем, поэтому `total`
   * может считать ещё не встреченный снятый.
   */
  async at(index: number): Promise<Result<ShownAnswer, DomainError>> {
    if (this.isEmpty()) return ok(EMPTY);
    const standing: PersonAnswer[] = [];
    let gone = 0;
    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const page: ReviewsPage = await this.page(offset);
      if (!page.ok) return page;
      standing.push(...page.value.standing);
      gone += page.value.gone;
      const answer = standing[index];
      if (answer) {
        return ok({ answer, index, total: page.value.total - gone });
      }
      offset = page.value.next;
    }
    const total = standing.length;
    const answer = standing[total - 1];
    return ok(answer ? { answer, index: total - 1, total } : EMPTY);
  }

  /**
   * Сколько отзывов стоит; чтение отказало — признак, а не ноль. Ради точности все
   * страницы не читаем: снятые за первой остаются в числе.
   */
  async count(): Promise<ReviewsCount> {
    if (this.isEmpty()) return { reviews: 0 };
    const page = await this.page(0);
    if (!page.ok) return { reviews: 0, reviewsSilent: true };
    return { reviews: page.value.total - page.value.gone };
  }

  /** Спрашивать не о ком или негде: пустой список polis поймёт так же. */
  private isEmpty(): boolean {
    const { personIds, polisIds } = this.about;
    return personIds.length === 0 || polisIds.length === 0;
  }

  private async page(offset: number): Promise<ReviewsPage> {
    const { personIds, polisIds, asCodes } = this.about;
    const page = await this.read(ListPersonAnswersUcDef, {
      personIds: [...personIds],
      polisIds: [...polisIds],
      asCodes: [...asCodes],
      ...{ offset, limit: PAGE },
    });
    if (!page.ok) return page;
    const { items, total, next } = page.value;
    const standing = items.filter((one) => ReviewSaid.of(one) !== undefined);
    const gone = items.length - standing.length;
    return ok({ standing, gone, total, next });
  }
}
