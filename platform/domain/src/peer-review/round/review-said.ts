import type { Timestamp } from 'dmg-core';
import { REVIEW_QUESTION_CODE } from './review-round.const';
import type {
  GoneWords,
  PastReview,
  RoundAnswer,
  SaidRecord,
  Words,
} from './review-said.types';

/**
 * Отзыв одного человека о другом: стоит ли он, снят ли и что было раньше. Снять
 * один отзыв из нескольких polis прямо не называет: вопрос остаётся без слов, но с
 * прежним текстом. Правило одно на экраны, счётчики и ответ агенту: снятый — не
 * пустой отзыв и не написанный.
 *
 * @see ./review-said.test.ts
 */
export class ReviewSaid {
  /** Слова, что стоят сейчас; нет — отзыв снят. */
  readonly text: string | undefined;
  /** День слов: тех, что стоят, а у снятого — последних. */
  readonly writtenAt: Timestamp;
  /** День самого первого текста: правка и снятие его не меняют. */
  readonly firstWrittenAt: Timestamp;
  /** Когда автор снял отзыв; нет — отзыв стоит. */
  readonly takenBackAt: Timestamp | undefined;
  /** Прежние тексты по дням, старые — первыми. */
  readonly past: readonly PastReview[];

  private constructor(
    now: Words | undefined,
    before: readonly GoneWords[],
    day: { readonly finishedAt: Timestamp; readonly erasedAt?: Timestamp },
  ) {
    const last = before.at(-1);
    this.text = now?.text;
    this.writtenAt = (now ?? last)?.at ?? day.finishedAt;
    this.firstWrittenAt = (before[0] ?? now)?.at ?? day.finishedAt;
    this.takenBackAt = now ? undefined : (last?.until ?? day.erasedAt);
    this.past = before.map((gone, i) => ({
      ...{ text: gone.text, until: gone.until },
      isTakenBack: ReviewSaid.isTakenBack(gone, before[i + 1] ?? now),
    }));
  }

  /** Из записи `listPersonAnswers`. */
  static of({ said, ...day }: SaidRecord): ReviewSaid {
    const told = said.find(({ question }) => question === REVIEW_QUESTION_CODE);
    const { words, at, previous = [] } = told ?? {};
    return new ReviewSaid(
      words === undefined ? undefined : { text: words, at },
      previous.flatMap(({ words: text, ...gone }) =>
        text === undefined ? [] : [{ text, ...gone }],
      ),
      day,
    );
  }

  /** Из ответа в круге; `undefined` — об этом человеке автор не писал никогда. */
  static inRound(
    { said, previous = [], finishedAt, erasedAt }: RoundAnswer,
    personId: string,
  ): ReviewSaid | undefined {
    const wordsAt = <T extends RoundAnswer['said'][number]>(
      all: readonly T[],
    ) =>
      all.flatMap(({ said: one, ...at }) =>
        at.personId === personId &&
        at.question === REVIEW_QUESTION_CODE &&
        'words' in one
          ? [{ ...at, text: one.words }]
          : [],
      );
    const [now] = wordsAt(said);
    const before = wordsAt(previous);
    if (finishedAt === undefined || (!now && before.length === 0)) {
      return undefined;
    }
    return new ReviewSaid(now, before, {
      finishedAt,
      ...(erasedAt !== undefined && { erasedAt }),
    });
  }

  /** Правка ставит новые слова в тот же миг; разрыв — значит, сперва сняли. */
  private static isTakenBack(
    { until, erased }: GoneWords,
    next: Words | undefined,
  ): boolean {
    return !!erased || !next || (next.at !== undefined && next.at > until);
  }
}
