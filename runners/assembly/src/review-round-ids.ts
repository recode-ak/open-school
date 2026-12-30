import { DeterministicId } from '@o-scl/be-stream';
import type {
  FateKey,
  ReviewRoundRole,
} from '@o-scl/domain/peer-review/contract';

/**
 * id круга отзывов и его строк — выводятся, а не выдаются: повтор открытия
 * попадает в тот же круг. Это адреса в данных школы и polis, менять строки
 * нельзя: по прежним окнам завелись бы вторые круги.
 *
 * @see ./review-round-ids.test.ts
 */
export class ReviewRoundIds {
  /** Круг о судьбе студента. У окон со случайным id он другой: перенос сменит. */
  readonly roundId: string;

  constructor({ scopeId, subjectId, fateKind }: FateKey) {
    this.roundId = new DeterministicId(
      `review-window:${scopeId}:${subjectId}:${fateKind}`,
    ).uuid();
  }

  /** Строка спрошенного: в круге у каждой роли один человек. */
  askedId(role: ReviewRoundRole): string {
    return new DeterministicId(`review-asked:${this.roundId}:${role}`).uuid();
  }
}
