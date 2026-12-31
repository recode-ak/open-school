import type { Timestamp } from 'dmg-core';
import { OwnRounds } from './own-rounds';
import { REVIEW_QUESTION_CODE } from './review-round.const';
import type { RoundAnswer, SaidRecord, Words } from './review-said.types';

/**
 * Отзыв одного человека о другом — тот, что стоит сейчас. Школа отзывов не снимает,
 * а в polis это может сделать другое приложение: слов тогда нет, и для школы нет
 * самого отзыва. Прежние тексты она не показывает (D-OS-30). Правило одно на
 * экраны, счётчики и ответ агенту.
 *
 * @see ./review-said.test.ts
 */
export class ReviewSaid {
  readonly text: string;
  /** День нынешних слов. */
  readonly writtenAt: Timestamp;
  /** День самого первого текста: правка его не меняет. */
  readonly firstWrittenAt: Timestamp;

  private constructor(now: Words, first: Words, finishedAt: Timestamp) {
    this.text = now.text;
    this.writtenAt = now.at ?? finishedAt;
    this.firstWrittenAt = first.at ?? finishedAt;
  }

  /** Из записи `listPersonAnswers`; `undefined` — не отзыв или он не стоит. */
  static of(record: SaidRecord): ReviewSaid | undefined {
    if (!OwnRounds.isReview(record)) return undefined;
    const { said, finishedAt } = record;
    const told = said.find(({ question }) => question === REVIEW_QUESTION_CODE);
    const wordsOf = (
      all: readonly Pick<SaidRecord['said'][number], 'words' | 'at'>[],
    ) =>
      all.flatMap(({ words: text, at }) =>
        text === undefined ? [] : [{ text, at }],
      );
    const [now] = wordsOf(told ? [told] : []);
    const [first = now] = wordsOf(told?.previous ?? []);
    return now && first && new ReviewSaid(now, first, finishedAt);
  }

  /** Из ответа в круге; `undefined` — отзыв об этом человеке не стоит. */
  static inRound(
    { said, previous = [], finishedAt }: RoundAnswer,
    personId: string,
  ): ReviewSaid | undefined {
    const wordsOf = (all: RoundAnswer['said']) =>
      all.flatMap(({ said: one, ...at }) =>
        at.personId === personId &&
        at.question === REVIEW_QUESTION_CODE &&
        'words' in one
          ? [{ text: one.words, at: at.at }]
          : [],
      );
    const [now] = wordsOf(said);
    const [first = now] = wordsOf(previous);
    if (finishedAt === undefined || !now || !first) return undefined;
    return new ReviewSaid(now, first, finishedAt);
  }
}
