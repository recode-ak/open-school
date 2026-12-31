import {
  OwnRounds,
  type PeerReviewModuleDef,
  RemindLastDayJobDef,
  RoundMarkAr,
  RoundTerm,
  UnfinishedInRoundDqs,
} from '@o-scl/domain/peer-review';
import { ListRoundProgressUcDef } from '@o-scl/domain/questionnaires/contract';
import { type DomainError, ok, type Result, type Timestamp } from 'dmg-core';
import {
  JobFromDef,
  type JobReport,
  type JobRun,
  type UnitOfWork,
} from 'dmg-core/app';
import type { PeerReviewDeps } from '../../peer-review.module';
import { PolisWalk } from '../polis-walk';
import { RoundMarkTurns } from '../round-mark-turns';

/** Круг и те, кто в нём не закончил. */
type Unfinished = ConstructorParameters<typeof UnfinishedInRoundDqs>[0] & {
  readonly roundId: string;
};

/**
 * Последний день круга: событие каждому, кто не нажал «Готово», один раз на круг.
 * Кто что успел, говорит polis; слов ответа в его ответе нет.
 *
 * @see ./remind-last-day.job.test.ts
 */
export class RemindLastDayJob extends JobFromDef<
  typeof RemindLastDayJobDef,
  PeerReviewDeps
> {
  private readonly walk: PolisWalk;

  constructor(deps: PeerReviewDeps, module: typeof PeerReviewModuleDef) {
    super(RemindLastDayJobDef, deps, module);
    this.walk = new PolisWalk(
      deps,
      this.def.name,
      'о последнем дне круга напомнит один из следующих прогонов',
    );
  }

  protected async run(job: JobRun): Promise<JobReport> {
    const at = this.now();
    // Ночью напоминать нельзя — незачем и спрашивать
    if (!this.resolve.expiryHours.has(at)) return { processed: 0, failed: 0 };
    const open = await this.call(
      ListRoundProgressUcDef,
      {},
      this.caller,
      job.trace,
    );
    const own = new OwnRounds(await this.resolve.roundsMovedAt());
    const turns = new RoundMarkTurns(this.resolve.taskTurns);
    const rounds = open.ok ? ok(this.ending(open.value.items, own, at)) : open;
    return this.walk.over(job, rounds, {
      keyOf: ({ roundId }) => roundId,
      step: (round, uow) => turns.take(uow, () => this.remind(round, uow)),
    });
  }

  /** Свои круги, у которых идут последние сутки. */
  private ending(
    items: readonly (Omit<Unfinished, 'expiresAt'> &
      Parameters<OwnRounds['has']>[0] & {
        readonly expiresAt?: Timestamp | undefined;
      })[],
    own: OwnRounds,
    at: Timestamp,
  ): Unfinished[] {
    const term = new RoundTerm(this.resolve.expiryHours);
    return items.flatMap(({ expiresAt, ...round }) =>
      expiresAt !== undefined && own.has(round) && term.isLastDay(expiresAt, at)
        ? [{ ...round, expiresAt }]
        : [],
    );
  }

  private async remind(
    round: Unfinished,
    uow: UnitOfWork,
  ): Promise<Result<boolean, DomainError>> {
    const { roundMarks, expiryHours } = this.resolve;
    const at = this.now();
    // Прогон бывает долгим: день мог кончиться посреди него
    if (!expiryHours.has(at)) return ok(false);
    const known = await roundMarks.findById(round.roundId);
    const mark = known ? ok(known) : RoundMarkAr.create(round.roundId, at);
    if (!mark.ok) return mark;
    const people = new UnfinishedInRoundDqs(round).people();
    const res = mark.value.remind(people, at);
    if (!res.ok) return res;
    if (res.value === 'reminded') uow.register(mark.value, roundMarks);
    return ok(res.value === 'reminded');
  }
}
