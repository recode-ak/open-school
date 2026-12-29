import {
  AppTaskCloser,
  AppTaskDiff,
  CloseAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import {
  GroupBasesDqs,
  GroupParticipantErrors,
  GroupParticipantTasks,
  KeepOutsiderUcDef,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Caller, err, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import {
  GroupFactsCollector,
  type OutsiderLoaded,
} from '../group-facts.collector';

type Input = ParsedInputOf<typeof KeepOutsiderUcDef>;

/** Участник с его записями студента и фактами оснований (может не быть). */
type Loaded = { readonly outsider: OutsiderLoaded | undefined };

/**
 * Решение оставить участника без основания: записи и роли читаются по
 * человеку участника, а не вызывающего; основания считает `GroupBasesDqs`,
 * состояние меняет `GroupParticipantAr.keep`. Запись грузится до Policy,
 * чтобы отказ права не раскрывал чужому, есть ли участник.
 */
export class KeepOutsiderUc extends UseCaseFromDef<
  typeof KeepOutsiderUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(KeepOutsiderUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ participantId }: Input) {
    const outsider = await new GroupFactsCollector(
      this.resolve,
    ).outsiderCandidate(participantId);
    return ok({ outsider });
  }

  protected async execute(
    { participantId }: Input,
    { outsider }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    if (outsider === undefined) {
      return err(GroupParticipantErrors.NOT_FOUND.make({ participantId }));
    }
    const { participant, records, facts } = outsider;
    const { school, polis } = this.resolve;
    const rule = new GroupParticipantTasks(polis.id, school.organizerIds());
    const before = rule.waiting(outsider);
    const hasBasis = new GroupBasesDqs(records, facts).hasBasis();
    const kept = participant.keep(hasBasis, this.now());
    if (!kept.ok) return kept;
    const diff = new AppTaskDiff(before, rule.waiting(outsider));
    const closed = await new AppTaskCloser({
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    }).close(diff.closing('done'));
    if (!closed.ok) return closed;
    uow.register(participant, this.resolve.participants);
    return ok({});
  }
}
