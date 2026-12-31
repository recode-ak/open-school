import {
  OwnRounds,
  type PeerReviewModuleDef,
  REVIEW_QUESTION_CODE,
  REVIEW_ROUND_PARTS,
  ReviewRoundRefs,
  ReviewSaid,
  ReviseReviewUcDef,
} from '@o-scl/domain/peer-review';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  GetRoundUcDef,
  ReviseAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { PeerReviewDeps } from '../../peer-review.module';
import { RoundSequels } from '../round-sequels';
import type { SequelRound } from '../round-sequels.types';

type Input = ParsedInputOf<typeof ReviseReviewUcDef>;
type Part = keyof typeof REVIEW_ROUND_PARTS;
type Fetched = {
  readonly part: Part;
  readonly roundId: string;
  /** Закрытый круг; нет — ещё идёт или отзыв снимают: сообщать не о чем. */
  readonly closed?: SequelRound;
  /** Прежнего текста нет: до сих пор автор об этом человеке не писал. */
  readonly isFirst?: boolean;
};

const PARTS = ['student', 'mentor', 'classmates'] as const satisfies Part[];

/**
 * «Исправить», «Снять» и «Написать заново» после «Готово»: отзыв меняет polis, о
 * новом тексте школа сообщает тому, о ком он; написал впервые — как о новом отзыве.
 * О снятии молчит и о правке, которая ждала утра, — тоже.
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
   * и миг переноса читаем до записи: откажи они после неё, сообщение пропало бы.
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
    if (!closed.ok) return closed;
    const own = new OwnRounds(await this.resolve.roundsMovedAt());
    const answer = closed.value.answers?.find((it) => it.askedId === askedId);
    const said = answer && ReviewSaid.inRound(answer, recipientId);
    return ok({
      ...{ part, roundId, isFirst: said === undefined },
      closed: { round: closed.value, isOwn: own.has(closed.value) },
    });
  }

  protected async execute(
    { askedId, recipientId, text }: Input,
    { part, roundId, closed, isFirst }: Fetched,
    _: UnitOfWork,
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

    const sequels = new RoundSequels({
      deps: this.resolve,
      createUow: () => this.createUow(trace),
    });
    const authorId = this.subject(caller).uuid;
    const review = { kind: 'revised', recipientId, authorId } as const;
    if (text === null) await sequels.silence(roundId, review);
    else if (closed) {
      await sequels.tell(closed, [
        {
          ...review,
          relation: REVIEW_ROUND_PARTS[part].author,
          streamId: v.parse(ReviewRoundRefs, closed.round.refs).streamId,
          ...(isFirst && { isFirst }),
        },
      ]);
    }
    return ok({ changed });
  }
}
