import {
  OwnRounds,
  type PeerReviewModuleDef,
  ReviewRoundRefs,
  SayOwnReviewWordUcDef,
} from '@o-scl/domain/peer-review';
import {
  GetRoundUcDef,
  RoundErrors,
  SayOwnWordUcDef,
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

type Input = ParsedInputOf<typeof SayOwnReviewWordUcDef>;
type Fetched = {
  /** Кому и о чём сообщать. */
  readonly closed: SequelRound;
};

/**
 * «Ответить» на отзывы о себе: слово ставит polis, школа сообщает тем, кто о
 * человеке сказал.
 *
 * @see ./say-own-review-word.uc.test.ts
 */
export class SayOwnReviewWordUc extends UseCaseFromDef<
  typeof SayOwnReviewWordUcDef,
  PeerReviewDeps,
  object,
  Identified,
  Fetched
> {
  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(SayOwnReviewWordUcDef, deps, module);
  }

  protected async load() {
    return ok({});
  }

  /** И круг, и миг переноса — до записи: откажи они после неё, сообщение пропало бы. */
  protected override async fetch(
    { roundId }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const round = await this.call(GetRoundUcDef, { roundId }, caller, trace);
    if (!round.ok) return round;
    if (!OwnRounds.isReview(round.value)) {
      return RoundErrors.NOT_FOUND.err({ roundId });
    }
    const rounds = new OwnRounds(await this.resolve.roundsMovedAt());
    const closed = { round: round.value, isOwn: rounds.has(round.value) };
    return ok({ closed });
  }

  protected async execute(
    { roundId, text }: Input,
    { closed }: Fetched,
    _: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const personId = this.subject(caller).uuid;
    const sequels = new RoundSequels({
      deps: this.resolve,
      createUow: () => this.createUow(trace),
    });
    const res = await this.call(
      SayOwnWordUcDef,
      { roundId, text },
      caller,
      trace,
    );
    if (!res.ok) return res;
    const { changed, authorIds } = res.value;
    if (!changed) return ok({ changed });

    const { streamId } = v.parse(ReviewRoundRefs, closed.round.refs);
    await sequels.tell(
      closed,
      authorIds.map((recipientId) => ({
        ...{ kind: 'own_word', recipientId, personId, streamId },
      })),
    );
    return ok({ changed });
  }
}
