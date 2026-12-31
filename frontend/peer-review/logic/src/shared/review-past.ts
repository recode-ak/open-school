import { ReviewSaid } from '@o-scl/domain/peer-review/contract';
import type { WholeRound } from './review-answer.types';
import type { PastEntry } from './review-past.types';
import { ReviewRoundFacts } from './review-round-facts';

type Answer = NonNullable<WholeRound['answers']>[number];
type OwnWord = NonNullable<WholeRound['ownWords']>[number];

/**
 * Закрытый круг отзывов, каким его читают «Прежний текст» и «Дописать своё»: кто
 * что говорил раньше и сказано ли о человеке. Пока круг открыт, ответов в нём нет.
 *
 * @see ../read-review-history/review-history.scode.test.ts
 */
export class ReviewPast {
  private constructor(
    private readonly round: WholeRound,
    readonly facts: ReviewRoundFacts,
  ) {}

  /** Круг не про отзывы — `undefined`. */
  static of(round: WholeRound): ReviewPast | undefined {
    const facts = ReviewRoundFacts.of(round);
    return facts && new ReviewPast(round, facts);
  }

  get isOpen(): boolean {
    return this.round.closed === undefined;
  }

  /** Чей ответ и спрашивали ли в нём об этом человеке. */
  answerAbout(askedId: string, personId: string): Answer | undefined {
    return this.round.answers?.find(
      (answer) =>
        answer.askedId === askedId && ReviewPast.asksAbout(answer, personId),
    );
  }

  /** Своё слово, что стоит сейчас, и всё прежнее, новое выше. */
  entries(answer: Answer, personId: string): readonly PastEntry[] {
    const own = this.ownWordOf(personId);
    const now: PastEntry[] =
      own?.text === undefined
        ? []
        : [{ kind: 'ownWord', text: own.text, at: own.at }];
    const said = ReviewSaid.inRound(answer, personId);
    const reviews = (said?.past ?? []).map(({ text, until, isTakenBack }) =>
      ReviewPast.gone('review', text, {
        until,
        ...(isTakenBack && { erased: true }),
      }),
    );
    const words = (own?.previous ?? []).map((past) =>
      ReviewPast.gone('ownWord', past.text, past),
    );
    const before = [...reviews, ...words];
    return [...now, ...before.sort((a, b) => (b.until ?? 0) - (a.until ?? 0))];
  }

  ownWordOf(personId: string): OwnWord | undefined {
    return this.round.ownWords?.find((word) => word.personId === personId);
  }

  /** Сказал ли о человеке кто-то другой; последнее слово — за polis. */
  isSaidAbout(personId: string): boolean {
    return (this.round.answers ?? []).some(
      ({ personId: authorId, said, previous = [] }) =>
        authorId !== personId &&
        [...said, ...previous].some((one) => one.personId === personId),
    );
  }

  private static asksAbout({ people = {} }: Answer, personId: string) {
    return Object.values(people)
      .flat()
      .some((person) => person.personId === personId);
  }

  private static gone(
    kind: PastEntry['kind'],
    text: string,
    { until, erased }: { readonly until: number; readonly erased?: true },
  ): PastEntry {
    return { kind, text, until, ...(erased && { erased }) };
  }
}
