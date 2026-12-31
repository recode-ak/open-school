import {
  OwnRounds,
  type PeerReviewModuleDef,
  REVIEW_QUESTION_CODE,
  REVIEW_ROUND_PARTS,
  ReviewRoundRefs,
  ReviseReviewUcDef,
} from '@o-scl/domain/peer-review';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type Caller, type Identified, type OutputOf, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { PeerReviewDeps } from '../../peer-review.module';
import { RoundSequels } from '../round-sequels';

type Input = ParsedInputOf<typeof ReviseReviewUcDef>;
type Part = keyof typeof REVIEW_ROUND_PARTS;
type Fetched = {
  readonly part: Part;
  readonly roundId: string;
  /** Закрытый круг; нет — ещё идёт или отзыв снимают: сообщать не о чем. */
  readonly closed?: OutputOf<typeof GetRoundUcDef>;
};

const PARTS = ['student', 'mentor', 'classmates'] as const satisfies Part[];

/**
 * «Исправить», «Снять» и «Написать заново» после «Готово»: отзыв меняет polis, о
 * новом тексте школа сообщает тому, о ком он. О снятии молчит и о правке, которая
 * ждала утра, — тоже.
 *
 * @see ./revise-review.uc.test.ts
 */
export class ReviseReviewUc extends UseCaseFromDef<
  typeof ReviseReviewUcDef,
  PeerReviewDeps,
  object,
  Identified,
  Fetched
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(ReviseReviewUcDef, deps, module);
  }

  protected async load() {
    return ok({});
  }

  /**
   * Часть листа, где спросили об этом человеке; чужую строку polis не отдаст. Круг
   * читаем до записи: замолчи polis после неё, сообщение пропало бы.
   */
  protected override async fetch(
    { askedId, recipientId, text }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const mine = await this.call(GetMyAnswerUcDef, { askedId }, caller, trace);
    if (!mine.ok) return mine;
    if (!OwnRounds.isReview(mine.value.round)) {
      return AnswerErrors.NOT_ASKED.err();
    }
    const { people, round } = mine.value;
    const part = PARTS.find((code) =>
      people?.[code]?.some(({ personId }) => personId === recipientId),
    );
    if (part === undefined) return AnswerErrors.OFF_PATH.err();
    const { roundId } = round;
    if (!round.closed || text === null) return ok({ part, roundId });
    const closed = await this.call(GetRoundUcDef, { roundId }, caller, trace);
    return closed.ok ? ok({ part, roundId, closed: closed.value }) : closed;
  }

  protected async execute(
    { askedId, recipientId, text }: Input,
    { part, roundId, closed }: Fetched,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const res = await this.call(
      ReviseAnswerUcDef,
      {
        ...{ askedId, part, personId: recipientId },
        question: REVIEW_QUESTION_CODE,
        said: text === null ? null : { words: text },
      },
      caller,
      trace,
    );
    if (!res.ok) return res;
    const { changed } = res.value;
    if (!changed) return ok({ changed });

    const { roundMarks, expiryHours, roundsMovedAt } = this.resolve;
    const sequels = new RoundSequels({
      ...{ roundMarks, expiryHours },
      rounds: new OwnRounds(roundsMovedAt()),
    });
    const authorId = this.subject(caller).uuid;
    const when = { at: this.now(), uow };
    if (text === null) {
      const review = { recipientId, authorId };
      const silenced = await sequels.silence(roundId, review, when);
      return silenced.ok ? ok({ changed }) : silenced;
    }
    if (!closed) return ok({ changed });
    const told = await sequels.tell(
      closed,
      [
        {
          ...{ kind: 'revised', recipientId, authorId },
          relation: REVIEW_ROUND_PARTS[part].author,
          streamId: v.parse(ReviewRoundRefs, closed.refs).streamId,
        },
      ],
      when,
    );
    return told.ok ? ok({ changed }) : told;
  }
}
