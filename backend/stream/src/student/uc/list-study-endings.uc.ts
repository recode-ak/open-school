import {
  ListStudyEndingsUcDef,
  type StreamModuleDef,
  type StudentAr,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof ListStudyEndingsUcDef>;
type Loaded = { readonly ended: readonly StudentAr[] };

/** `listStudyEndings`: у кого учёба кончилась после `since`. */
export class ListStudyEndingsUc extends UseCaseFromDef<
  typeof ListStudyEndingsUcDef,
  StreamDeps,
  Loaded,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListStudyEndingsUcDef, deps, module);
  }

  protected async load({ since }: Input) {
    return ok({ ended: await this.resolve.students.findEndedSince(since) });
  }

  protected async execute(_: Input, { ended }: Loaded) {
    return ok(ended.flatMap((student) => student.ending() ?? []));
  }
}
