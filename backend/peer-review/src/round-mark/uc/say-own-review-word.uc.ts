import {
  OwnRounds,
  type PeerReviewModuleDef,
  ReviewRoundRefs,
  SayOwnReviewWordUcDef,
} from '@o-scl/domain/peer-review';
import {
  EraseOwnWordUcDef,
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
  /** Своё слово сейчас стоит. */
  readonly hasWord: boolean;
  /** Кому и о чём сообщать; нет — слово снимают. */
  readonly closed?: SequelRound;
};

/**
 * «Дописать своё» и «Снять»: слово меняет polis, о новом школа сообщает тем, кто о
 * человеке сказал. О снятии молчит и о слове, которое ждало утра, — тоже.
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
    { roundId, text }: Input,
    _: object,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const round = await this.call(GetRoundUcDef, { roundId }, caller, trace);
    if (!round.ok) return round;
    if (!OwnRounds.isReview(round.value)) {
      return RoundErrors.NOT_FOUND.err({ roundId });
    }
    const personId = this.subject(caller).uuid;
    const mine = round.value.ownWords?.find((it) => it.personId === personId);
    const hasWord = mine?.text !== undefined;
    if (text === null) return ok({ hasWord });
    const rounds = new OwnRounds(await this.resolve.roundsMovedAt());
    const closed = { round: round.value, isOwn: rounds.has(round.value) };
    return ok({ hasWord, closed });
  }

  protected async execute(
    { roundId, text }: Input,
    { hasWord, closed }: Fetched,
    _: UnitOfWork,
    caller: Caller<Identified>,
    trace: Trace,
  ) {
    const personId = this.subject(caller).uuid;
    const sequels = new RoundSequels({
      deps: this.resolve,
      createUow: () => this.createUow(trace),
    });
    if (text === null) {
      const gone = await this.call(
        EraseOwnWordUcDef,
        { roundId },
        caller,
        trace,
      );
      if (!gone.ok) return gone;
      await sequels.silence(roundId, { kind: 'own_word', personId });
      return ok({ changed: hasWord });
    }
    const res = await this.call(
      SayOwnWordUcDef,
      { roundId, text },
      caller,
      trace,
    );
    if (!res.ok) return res;
    const { changed, authorIds } = res.value;
    if (!changed || !closed) return ok({ changed });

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
