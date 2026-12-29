import {
  AppTaskCloser,
  AppTaskDiff,
  CloseAppTaskUcDef,
} from '@o-scl/domain/projects/contract';
import {
  ApproveJoinRequestUcDef,
  GroupParticipantErrors,
  GroupParticipantTasks,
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

type Input = ParsedInputOf<typeof ApproveJoinRequestUcDef>;

/** Участник с его записями студента и фактами оснований (может не быть). */
type Loaded = { readonly candidate: OutsiderLoaded | undefined };

/**
 * Одобрение заявки организатором: запись грузится до Policy, чтобы отказ
 * права не раскрывал чужому, есть ли участник (нет — `NOT_FOUND` уже после
 * права). Переход — `GroupParticipantAr.approve`, запись — UoW.
 */
export class ApproveJoinRequestUc extends UseCaseFromDef<
  typeof ApproveJoinRequestUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ApproveJoinRequestUcDef, deps, module);
  }

  override handle(input: unknown, caller: Caller<StreamUser>, trace: Trace) {
    return this.resolve.taskTurns.run('tasks', () =>
      super.handle(input, caller, trace),
    );
  }

  protected async load({ participantId }: Input) {
    const collector = new GroupFactsCollector(this.resolve);
    return ok({ candidate: await collector.outsiderCandidate(participantId) });
  }

  protected async execute(
    { participantId }: Input,
    { candidate }: Loaded,
    uow: UnitOfWork,
    caller: Caller<StreamUser>,
    trace: Trace,
  ) {
    if (candidate === undefined) {
      return err(GroupParticipantErrors.NOT_FOUND.make({ participantId }));
    }
    const { participant } = candidate;
    const { school, polis } = this.resolve;
    const rule = new GroupParticipantTasks(polis.id, school.organizerIds());
    const before = rule.waiting(candidate);
    const approved = participant.approve(this.now());
    if (!approved.ok) return approved;
    const diff = new AppTaskDiff(before, rule.waiting(candidate));
    const closed = await new AppTaskCloser({
      close: (task) => this.call(CloseAppTaskUcDef, task, caller, trace),
      ...{ logger: this.resolve.app.logger, name: this.def.name },
    }).close(diff.closing('done'));
    if (!closed.ok) return closed;
    uow.register(participant, this.resolve.participants);
    return ok({});
  }
}
