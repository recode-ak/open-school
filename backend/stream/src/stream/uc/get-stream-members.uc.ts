import {
  GetStreamMembersUcDef,
  StreamMembersDqs,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof GetStreamMembersUcDef>;

/**
 * Состав потока: полис, название, старт и ментор — из потока, студенты — факты участников
 * `StreamMembersDqs` (без заявок) без `settled` (это вопрос правила
 * завершения) и отставание `roster` на момент запроса. Потока нет — `undefined`.
 */
export class GetStreamMembersUc extends UseCaseFromDef<
  typeof GetStreamMembersUcDef,
  StreamDeps,
  undefined,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStreamMembersUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute({ streamId }: Input, _: undefined, __: UnitOfWork) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return ok(undefined);

    const students = await this.resolve.students.findByStream(streamId);
    const { mentorId, title, startDate } = stream.view();
    const { polisId } = new DerivedPolisIds(this.resolve.polis.id, streamId);
    const members = new StreamMembersDqs(stream, students);
    return ok({
      ...{ polisId, title, startDate, mentorId },
      students: members
        .memberFacts()
        .map(({ studentId, userId, status, neverStarted, inProgress }) => ({
          studentId,
          userId,
          status,
          neverStarted,
          inProgress,
        })),
      roster: members.roster(this.now()),
    });
  }
}
