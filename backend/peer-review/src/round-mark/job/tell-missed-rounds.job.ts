import {
  OwnRounds,
  type PeerReviewModuleDef,
  TellMissedRoundsJobDef,
} from '@o-scl/domain/peer-review';
import { SCHOOL_APP } from '@o-scl/domain/projects/contract';
import {
  GetRoundUcDef,
  ListRoundsUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { type DomainError, type OutputOf, ok, type Result } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type Trace,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { PolisWalk } from '../polis-walk';
import { RoundMarkTurns } from '../round-mark-turns';
import { RoundTelling } from '../round-telling';

type Listed = OutputOf<typeof ListRoundsUcDef>['items'][number];

/** Больше polis на страницу не отдаёт. */
const PAGE = 50;

/**
 * Сверка закрытых кругов: весть о конце пропала — школа говорит о круге сама, тем
 * же правилом (`RoundTelling`). До какого времени сверено, не хранит: круг,
 * закрытый по сроку, polis датирует сроком, а не мигом записи, и лежал он три
 * часа — такой круг оказался бы позади закладки. Поэтому каждый раз вся неделя, а
 * сказанное отсекает отметка.
 *
 * @see ./tell-missed-rounds.job.test.ts
 */
export class TellMissedRoundsJob extends JobFromDef<
  typeof TellMissedRoundsJobDef,
  PeerReviewDeps
> {
  private readonly walk: PolisWalk;

  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(TellMissedRoundsJobDef, deps, module);
    this.walk = new PolisWalk(
      deps,
      this.def.name,
      'о закрытых кругах, весть о которых пропала, скажет один из следующих прогонов',
    );
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const { roundMarks, expiryHours, roundsMovedAt, taskTurns } = this.resolve;
    const own = new OwnRounds(await roundsMovedAt());
    const closed = await this.closed(own, job.trace);
    const telling = new RoundTelling({
      ...{ marks: roundMarks, hours: expiryHours, rounds: own },
      turns: new RoundMarkTurns(taskTurns),
      now: () => this.now(),
      getRound: (input) =>
        this.call(GetRoundUcDef, input, this.caller, job.trace),
    });
    const report = await this.walk.over(job, closed, {
      keyOf: ({ roundId }) => roundId,
      step: async ({ roundId }, uow) => {
        const mark = await roundMarks.findById(roundId);
        return mark?.isTold ? ok(false) : telling.tell(roundId, uow);
      },
    });
    // Обход считает молчание на списке пустым прогоном, а читатель шины по
    // чистому прогону решит, что пропущенное догнали
    return closed.ok ? report : { processed: 0, failed: 1 };
  }

  /** Все страницы или отказ: по части списка не понять, что пропущено. */
  private async closed(
    own: OwnRounds,
    trace: Trace,
  ): Promise<Result<Listed[], DomainError>> {
    const closedAfter = own.closedSince(this.now());
    const found: Listed[] = [];
    for (let offset: number | undefined = 0; offset !== undefined; ) {
      const page: Result<
        OutputOf<typeof ListRoundsUcDef>,
        DomainError
      > = await this.call(
        ListRoundsUcDef,
        {
          ...{ app: SCHOOL_APP, open: false, closedAfter },
          ...{ limit: PAGE, offset },
        },
        this.caller,
        trace,
      );
      if (!page.ok) return page;
      found.push(...page.value.items.filter((round) => own.has(round)));
      offset = page.value.next;
    }
    return ok(found);
  }
}
