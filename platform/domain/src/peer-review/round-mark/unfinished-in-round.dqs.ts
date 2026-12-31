import type { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import type { OutputOf, Timestamp } from 'dmg-core';
import * as v from 'valibot';
import { ReviewRoundRefs } from '../round/review-round-refs';
import type { RoundReminder } from './round-mark.types';

type Progress = OutputOf<typeof ListRoundProgressUcDef>['items'][number];
type Asked = Progress['asked'][number];

/** Круг со сроком из `listRoundProgress` — что в нём читает школа. */
type Round = Pick<Progress, 'refs'> & {
  readonly expiresAt: Timestamp;
  readonly asked: readonly Pick<Asked, 'askedId' | 'personId' | 'state'>[];
};

/**
 * DQS: чьего отзыва в открытом круге ещё нет: не написал и не пропустил. Только
 * читает.
 *
 * @see ./unfinished-in-round.dqs.test.ts
 */
export class UnfinishedInRoundDqs {
  constructor(private readonly round: Round) {}

  people(): RoundReminder[] {
    const { refs, expiresAt, asked } = this.round;
    const { streamId, subjectId } = v.parse(ReviewRoundRefs, refs);
    return asked
      .filter(({ state }) => state !== 'finished')
      .map(({ askedId, personId }) => ({
        ...{ askedId, personId, expiresAt, streamId, subjectId },
      }));
  }
}
