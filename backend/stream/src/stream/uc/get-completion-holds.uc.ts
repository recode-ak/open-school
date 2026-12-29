import { ListTasksUcDef } from '@o-scl/domain/projects/contract';
import {
  type GetCompletionHoldsUcDef as Def,
  GetCompletionHoldsUcDef,
  type PolisTask,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  StreamHoldsDqs,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Caller, err, ok, type Trace } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof Def>;
type Loaded = { readonly stream: StreamAr };
type Fetched = { readonly tasks: readonly PolisTask[] };

/**
 * Что держит завершение потока — по делам его полиса, тем же правилом, каким
 * решает само завершение.
 *
 * @see ./get-completion-holds.uc.test.ts
 */
export class GetCompletionHoldsUc extends UseCaseFromDef<
  typeof Def,
  StreamDeps,
  Loaded,
  StreamUser,
  Fetched
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetCompletionHoldsUcDef, deps, module);
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ stream });
  }

  protected override async fetch(
    { streamId }: Input,
    _: Loaded,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const tasks = await this.call(ListTasksUcDef, { polisId }, caller, trace);
    return tasks.ok ? ok({ tasks: tasks.value }) : tasks;
  }

  protected async execute(_: Input, { tasks }: Loaded & Fetched) {
    const holds = new StreamHoldsDqs(tasks, this.now());
    const reviews = holds.reviews();
    if (reviews === undefined) {
      const others = holds.others();
      return ok({
        held: holds.isHeld(),
        ...(others.length > 0 && { tasks: others }),
      });
    }
    const { personIds, until } = reviews;
    const day = new SchoolDay(this.resolve.schoolZone);
    return ok({
      held: true,
      reviews: {
        userIds: [...personIds],
        ...(until !== undefined && { until: day.dayOf(until) }),
      },
    });
  }
}
