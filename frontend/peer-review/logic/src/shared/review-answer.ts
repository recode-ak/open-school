import {
  type CampaignAuthorRole,
  ReviewSaid,
} from '@o-scl/domain/peer-review/contract';
import { AnswerErrors } from '@o-scl/domain/questionnaires/contract';
import { CoreErrors, type DomainError } from 'dmg-core';
import type {
  MyAnswer,
  Recipient,
  RoundCard,
  RoundStatus,
  WholeRound,
} from './review-answer.types';
import { ReviewRoundFacts } from './review-round-facts';

/** Отказы «такого окна у человека нет». */
const ABSENT: readonly string[] = [
  AnswerErrors.NOT_ASKED.code,
  CoreErrors.ACCESS_DENIED.code,
];

/**
 * Мой ответ в круге отзывов: кому пишу, что записано и отправлено ли. Один
 * разбор на окно, ввод, карточку «На мне» и сообщение «Окно закрылось».
 *
 * @see ./review-answer.test.ts
 */
export class ReviewAnswer {
  private constructor(
    private readonly mine: MyAnswer,
    readonly facts: ReviewRoundFacts,
    private readonly round: WholeRound | undefined,
  ) {}

  /**
   * Круг не про отзывы — `undefined`. `round` — тот же круг целиком: свой ответ
   * снятый отзыв от ненаписанного не отличает, а круг отличает — когда закрыт.
   */
  static of(mine: MyAnswer, round?: WholeRound): ReviewAnswer | undefined {
    const facts = ReviewRoundFacts.of(mine.round);
    return facts && new ReviewAnswer(mine, facts, round);
  }

  /** Чужое окно и прежняя кнопка неотличимы: чьё оно, не раскрываем. */
  static isAbsent(error: DomainError): boolean {
    return ABSENT.includes(error.code);
  }

  get status(): RoundStatus {
    const { closed } = this.mine.round;
    if (this.isSent) return closed ? 'opened' : 'sent';
    if (!closed) return 'open';
    return closed.by === 'app' ? 'returned' : 'closed';
  }

  /** «Готово» нажато — и пока окно открыто, и когда закрыто. */
  get isSent(): boolean {
    return this.mine.answer.state === 'finished';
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
        const takenBackAt = this.takenBackAt(personId);
        return {
          ...{ personId, part },
          role: part === 'mentor' ? ('mentor' as const) : ('student' as const),
          ...(text !== undefined && { text }),
          ...(takenBackAt !== undefined && { takenBackAt }),
        };
      }),
    );
  }

  /** Сколько отзывов записано; снятый — уже нет. */
  get done(): number {
    return this.recipients.filter(({ text }) => text !== undefined).length;
  }

  private takenBackAt(personId: string): number | undefined {
    const answer = this.round?.answers?.find(
      ({ askedId }) => askedId === this.mine.askedId,
    );
    return answer && ReviewSaid.inRound(answer, personId)?.takenBackAt;
  }

  private textFor(part: string, personId: string): string | undefined {
    const said = this.mine.answer.steps.find(
      (step) => step.part === part && step.personId === personId,
    )?.said;
    return said && 'words' in said ? said.words : undefined;
  }
}
