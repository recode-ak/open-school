import {
  CloseReturnedRoundsJobDef,
  type FateMembers,
  OwnRounds,
  type PeerReviewModuleDef,
  ReviewRoundRefs,
  StudentFateDqs,
} from '@o-scl/domain/peer-review';
import {
  CloseRoundUcDef,
  ListRoundProgressUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { GetStreamMembersUcDef } from '@o-scl/domain/stream/contract';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import * as v from 'valibot';
import type { PeerReviewDeps } from '../../peer-review.module';
import { PolisWalk } from '../polis-walk';
import { RoundClosing } from '../round-closing';

/** Составы потоков на один прогон: у потока кругов бывает несколько. */
type Members = Map<string, FateMembers | undefined>;

/**
 * Сверка кругов «ушёл» с составом потока: студент снова учится — круг закрыт.
 * Нужна, когда polis молчал в минуту возврата или круг открылся после него.
 *
 * @see ./close-returned-rounds.job.test.ts
 */
export class CloseReturnedRoundsJob extends JobFromDef<
  typeof CloseReturnedRoundsJobDef,
  PeerReviewDeps
> {
  private readonly walk: PolisWalk;

  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(CloseReturnedRoundsJobDef, deps, module);
    this.walk = new PolisWalk(
      deps,
      this.def.name,
      'круги вернувшихся закроет один из следующих прогонов',
    );
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const { caller } = this;
    const { trace } = job;
    const open = await this.call(ListRoundProgressUcDef, {}, caller, trace);
    const own = new OwnRounds(await this.resolve.roundsMovedAt());
    const left = open.ok
      ? ok(open.value.items.filter((round) => own.isLeft(round)))
      : open;
    const closing = new RoundClosing((input) =>
      this.call(CloseRoundUcDef, input, caller, trace),
    );
    const members: Members = new Map();
    return this.walk.over(job, left, {
      keyOf: ({ roundId }) => roundId,
      step: async ({ roundId, refs }) => {
        const back = await this.hasReturned(refs, members, trace);
        if (!back.ok || !back.value) return back;
        const res = await closing.close(roundId);
        return res.ok ? ok(res.value === 'closed') : res;
      },
    });
  }

  private async hasReturned(
    refs: unknown,
    members: Members,
    trace: Trace,
  ): Promise<Result<boolean, DomainError>> {
    const { streamId, subjectId } = v.parse(ReviewRoundRefs, refs);
    if (!members.has(streamId)) {
      const input = { streamId };
      const res = await this.call(
        ...([GetStreamMembersUcDef, input, this.caller, trace] as const),
      );
      if (!res.ok) return res;
      members.set(streamId, res.value);
    }
    const view = members.get(streamId);
    return ok(
      view !== undefined && new StudentFateDqs(view).hasReturned(subjectId),
    );
  }
}
