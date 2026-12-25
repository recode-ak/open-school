import {
  GetGroupOutsiderUcDef,
  GroupOutsiderStatusDqs,
  GroupParticipantErrors,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { err, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import {
  GroupFactsCollector,
  type OutsiderLoaded,
} from '../group-facts.collector';

type Input = ParsedInputOf<typeof GetGroupOutsiderUcDef>;

/** Участник с его записями студента и фактами оснований (может не быть). */
type Loaded = { readonly outsider: OutsiderLoaded | undefined };

/**
 * Участник без основания для карточки задачи: человек, момент входа и решение
 * по нему (`GroupOutsiderStatusDqs`). Записи и роли читаются по человеку
 * участника, как у `excludeOutsider`; грузятся до Policy, чтобы отказ права
 * не раскрывал чужому, есть ли участник.
 */
export class GetGroupOutsiderUc extends UseCaseFromDef<
  typeof GetGroupOutsiderUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetGroupOutsiderUcDef, deps, module);
  }

  protected async load({ participantId }: Input) {
    const outsider = await new GroupFactsCollector(
      this.resolve,
    ).outsiderCandidate(participantId);
    return ok({ outsider });
  }

  protected async execute({ participantId }: Input, { outsider }: Loaded) {
    if (outsider === undefined) {
      return err(GroupParticipantErrors.NOT_FOUND.make({ participantId }));
    }
    const { participant, records, facts } = outsider;
    const status = new GroupOutsiderStatusDqs({
      participant,
      records,
      facts,
    }).status();
    const since = participant.outsiderSince();
    return ok({
      userId: participant.personId(),
      ...(since === undefined ? {} : { since }),
      status,
    });
  }
}
