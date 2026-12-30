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

type Input = ParsedInputOf<typeof SayOwnReviewWordUcDef>;
type Fetched = { readonly round: OutputOf<typeof GetRoundUcDef> };

/**
 * «Дописать своё»: слово ставит polis, школа сообщает тем, кто о человеке сказал.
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

  protected override async fetch(
    { roundId }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const round = await this.call(GetRoundUcDef, { roundId }, caller, trace);
    if (!round.ok) return round;
    return OwnRounds.isReview(round.value)
      ? ok({ round: round.value })
      : RoundErrors.NOT_FOUND.err({ roundId });
  }

  protected async execute(
    { roundId, text }: Input,
    { round }: Fetched,
    uow: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const res = await this.call(
      SayOwnWordUcDef,
      { roundId, text },
      caller,
      trace,
    );
    if (!res.ok) return res;
    const { changed, authorIds } = res.value;
    if (!changed) return ok({ changed });

    const { streamId } = v.parse(ReviewRoundRefs, round.refs);
    const personId = this.subject(caller).uuid;
    const { roundMarks, expiryHours, roundsMovedAt } = this.resolve;
    const told = await new RoundSequels({
      ...{ roundMarks, expiryHours },
      rounds: new OwnRounds(roundsMovedAt()),
    }).tell(
      round,
      authorIds.map((recipientId) => ({
        ...{ kind: 'own_word', recipientId, personId, streamId },
      })),
      { at: this.now(), uow },
    );
    return told.ok ? ok({ changed }) : told;
  }
}
