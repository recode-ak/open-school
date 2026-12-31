import {
  type FateMembers,
  ReviewRound,
  type RoundTerm,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import {
  type OpenRoundUcDef,
  PolisErrors,
} from '@o-scl/domain/questionnaires/contract';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import {
  type DomainError,
  type InputOf,
  type OutputOf,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import type { PeerReviewDeps } from '../peer-review.module';

/**
 * Что вышло с кругом: открыт; уже есть — повторять незачем; ушедший вернулся или
 * записан снова; потока больше нет — спрашивать некого; поток завершён — полис
 * закрыт, и круга не будет.
 */
export type RoundOpeningResult =
  | 'opened'
  | 'exists'
  | 'returned'
  | 'no_stream'
  | 'closed';

/** Чем открывает тот, кто зовёт: его вызовы потока и polis, id из ключей. */
type Port = Pick<PeerReviewDeps, 'polisOf' | 'roundIdsOf'> & {
  members(
    streamId: string,
  ): Promise<Result<FateMembers | undefined, DomainError>>;
  openRound(
    input: InputOf<typeof OpenRoundUcDef>,
  ): Promise<Result<OutputOf<typeof OpenRoundUcDef>, DomainError>>;
  readonly term: RoundTerm;
};

/**
 * Открыть в polis круг отзывов о судьбе студента — одно правило на реакцию,
 * которая открывает его сразу, и на задание, которое открывает пропущенный. Не
 * операция: реакция операций своего модуля не зовёт (MAN-05). id круга и строк
 * выведены из ключа, поэтому после отказа или потерянного ответа повтор
 * безопасен: круг уже есть — `exists`, и срок у него первый.
 *
 * @see ./round-opening.test.ts
 */
export class RoundOpening {
  /** Почему круга не будет — строка журнала: пишет тот, кто звал. */
  static readonly NO_ROUND = {
    no_stream: 'Потока больше нет: об этой учёбе отзывов не спросить',
    closed: 'Поток уже завершён: об этой учёбе отзывов не спросить',
  } as const;

  constructor(private readonly port: Port) {}

  async open(
    ending: StudyEnding,
    at: Timestamp,
  ): Promise<Result<RoundOpeningResult, DomainError>> {
    const key = StudentFateDqs.keyOf(ending);
    const members = await this.port.members(key.scopeId);
    if (!members.ok) return members;
    if (!members.value) return ok('no_stream');

    const fates = new StudentFateDqs(members.value);
    if (ending.kind === 'abandoned' && !fates.stillLeft(ending)) {
      return ok('returned');
    }
    const ids = this.port.roundIdsOf(key);
    const round = new ReviewRound({
      ...{ roundId: ids.roundId, key },
      askedIds: {
        mentor: ids.askedId('mentor'),
        student: ids.askedId('student'),
      },
      polisId: this.port.polisOf(key.scopeId),
      mentorId: members.value.mentorId,
      ...{ fate: fates.of(ending), settledAt: at },
      expiresAt: this.port.term.endsAt(at),
    });
    const res = await this.port.openRound(round.input());
    if (res.ok) return ok(res.value.opened ? 'opened' : 'exists');
    return res.error.code === PolisErrors.CLOSED.code ? ok('closed') : res;
  }
}
