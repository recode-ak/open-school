import type { WholeRound } from './review-answer.types';
import { ReviewRoundFacts } from './review-round-facts';

type Answer = NonNullable<WholeRound['answers']>[number];
type OwnWord = NonNullable<WholeRound['ownWords']>[number];

/**
 * Закрытый круг отзывов, каким его читают «Целиком» и «Ответить»: чей отзыв, чем на
 * него ответили и сказано ли о человеке. Пока круг открыт, ответов в нём нет.
 *
 * @see ../read-whole-review/whole-review.scode.test.ts
 */
export class ReviewedRound {
  private constructor(
    private readonly round: WholeRound,
    readonly facts: ReviewRoundFacts,
  ) {}

  /** Круг не про отзывы — `undefined`. */
  static of(round: WholeRound): ReviewedRound | undefined {
    const facts = ReviewRoundFacts.of(round);
    return facts && new ReviewedRound(round, facts);
  }

  get isOpen(): boolean {
    return this.round.closed === undefined;
  }

  /** Чей ответ и спрашивали ли в нём об этом человеке. */
  answerAbout(askedId: string, personId: string): Answer | undefined {
    return this.round.answers?.find(
      (answer) =>
        answer.askedId === askedId && ReviewedRound.asksAbout(answer, personId),
    );
  }

  ownWordOf(personId: string): OwnWord | undefined {
    return this.round.ownWords?.find((word) => word.personId === personId);
  }

  /** Сказано ли о человеке, пусть потом и стёрто; последнее слово — за polis. */
  isSaidAbout(personId: string): boolean {
    return (this.round.answers ?? []).some(({ said, previous = [] }) =>
      [...said, ...previous].some((one) => one.personId === personId),
    );
  }

  private static asksAbout({ people = {} }: Answer, personId: string) {
    return Object.values(people)
      .flat()
      .some((person) => person.personId === personId);
  }
}
