import {
  GetUserMentoringUcDef,
  SchoolDay,
  type StreamModuleDef,
  UserMentoringDqs,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof GetUserMentoringUcDef>;

/**
 * Сводка «Менторство» человека из входа: его потоки и записи этих потоков одной выборкой,
 * сборка `UserMentoringDqs`. Ничего не пишет.
 */
export class GetUserMentoringUc extends UseCaseFromDef<
  typeof GetUserMentoringUcDef,
  StreamDeps,
  undefined,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetUserMentoringUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute({ userId }: Input, _: undefined, __: UnitOfWork) {
    const { students, streams, schoolZone, polis } = this.resolve;
    const polisOf = (streamId: string) =>
      new DerivedPolisIds(polis.id, streamId).polisId;
    const own = await streams.findAll({ mentorId: userId });
    const records = await students.findByStreams(
      own.map((stream) => stream.uuid),
    );
    return ok(
      new UserMentoringDqs(
        own,
        records,
        new SchoolDay(schoolZone),
        polisOf,
      ).build(this.now()),
    );
  }
}
