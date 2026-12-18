import {
  GetStreamProgressUcDef,
  SchoolDay,
  type StreamAr,
  StreamErrors,
  type StreamModuleDef,
  StreamProgressDqs,
} from '@o-scl/domain/stream';
import { err, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps } from '../../stream.module';

type Input = ParsedInputOf<typeof GetStreamProgressUcDef>;
type Loaded = { readonly stream: StreamAr };

/**
 * Список студентов потока: поток и его студенты читаются по разу (не по
 * запросу на студента), строки и сводку на `this.now()` собирает
 * `StreamProgressDqs`; последний день паузы — днём школы (`schoolZone`).
 */
export class GetStreamProgressUc extends UseCaseFromDef<
  typeof GetStreamProgressUcDef,
  StreamDeps,
  Loaded,
  Identified
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetStreamProgressUcDef, deps, module);
  }

  protected async load({ streamId }: Input) {
    const stream = await this.resolve.streams.findById(streamId);
    if (!stream) return err(StreamErrors.NOT_FOUND.make({ streamId }));
    return ok({ stream });
  }

  protected async execute(_: Input, { stream }: Loaded, __: UnitOfWork) {
    const { students: repo, schoolZone } = this.resolve;
    const students = await repo.findByStream(stream.uuid);
    return ok(
      new StreamProgressDqs(stream, students, new SchoolDay(schoolZone)).build(
        this.now(),
      ),
    );
  }
}
