import type { CampaignAuthorRole } from '@o-scl/domain/peer-review/contract';
import { AnswerErrors } from '@o-scl/domain/questionnaires/contract';
import { CoreErrors, type DomainError } from 'dmg-core';
import type {
  MyAnswer,
  Recipient,
  RoundCard,
  RoundStatus,
} from './review-answer.types';
import { ReviewRoundFacts } from './review-round-facts';

/** Отказы «такого окна у человека нет». */
const ABSENT: readonly string[] = [
  AnswerErrors.NOT_ASKED.code,
  CoreErrors.ACCESS_DENIED.code,
];

/**
 * Мой ответ в круге отзывов: кому пишу, что записано и закончен ли он. Один
 * разбор на окно, ввод и карточку «На мне».
 *
 * @see ./review-answer.test.ts
 */
export class ReviewAnswer {
  private constructor(
    private readonly mine: MyAnswer,
    readonly facts: ReviewRoundFacts,
  ) {}

  /** Круг не про отзывы — `undefined`. */
  static of(mine: MyAnswer): ReviewAnswer | undefined {
    const facts = ReviewRoundFacts.of(mine.round);
    return facts && new ReviewAnswer(mine, facts);
  }

  /** Чужое окно и прежняя кнопка неотличимы: чьё оно, не раскрываем. */
  static isAbsent(error: DomainError): boolean {
    return ABSENT.includes(error.code);
  }

  get status(): RoundStatus {
    if (this.mine.answer.state === 'finished') return 'finished';
    const { closed } = this.mine.round;
    if (!closed) return 'open';
    return closed.by === 'app' ? 'returned' : 'closed';
  }

  get myRole(): CampaignAuthorRole {
    return this.mine.sheet.code === 'mentor' ? 'mentor' : 'subject';
  }

  get card(): RoundCard {
    return this.facts.cardFor(this.myRole);
  }

  /** О ком спрашивают, по порядку частей листа. */
  get recipients(): readonly Recipient[] {
    const { sheet, people = {} } = this.mine;
    return sheet.parts.flatMap(({ code: part }) =>
      (people[part] ?? []).map(({ personId }) => {
        const text = this.textFor(part, personId);
        return {
          ...{ personId, part },
          role: part === 'mentor' ? ('mentor' as const) : ('student' as const),
          ...(text !== undefined && { text }),
        };
      }),
    );
  }

  /** О ком пишут первым — менторе, а у ментора о студенте: с ним ответ закончен. */
  get first(): Recipient | undefined {
    return this.recipients.find(({ part }) => part !== 'classmates');
  }

  /** Следующий после этого человека, о ком ещё не написано. */
  nextAfter(personId: string): Recipient | undefined {
    const at = this.recipients.findIndex((one) => one.personId === personId);
    return this.recipients.slice(at + 1).find(({ text }) => text === undefined);
  }

  private textFor(part: string, personId: string): string | undefined {
    const said = this.mine.answer.steps.find(
      (step) => step.part === part && step.personId === personId,
    )?.said;
    return said && 'words' in said ? said.words : undefined;
  }
}
