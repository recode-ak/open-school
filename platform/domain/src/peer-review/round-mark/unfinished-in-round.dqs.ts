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
 * DQS: кто в открытом круге ещё не нажал «Готово» и что ему сказать: ещё не писал
 * или написал, но не отправил. Только читает.
 *
 * @see ./unfinished-in-round.dqs.test.ts
 */
export class UnfinishedInRoundDqs {
  constructor(private readonly round: Round) {}

  people(): RoundReminder[] {
    const { refs, expiresAt, asked } = this.round;
    const { streamId, subjectId } = v.parse(ReviewRoundRefs, refs);
    return asked.flatMap(({ askedId, personId, state }) => {
      if (state === 'finished') return [];
      const progress = state === 'started' ? 'not_sent' : 'not_written';
      return [
        {
          askedId,
          personId,
          progress,
          expiresAt,
          streamId,
          subjectId,
        } as const,
      ];
    });
  }
}
