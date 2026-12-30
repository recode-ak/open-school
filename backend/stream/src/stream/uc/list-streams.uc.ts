import { ListStreamsUcDef, type StreamModuleDef } from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof ListStreamsUcDef>;

export class ListStreamsUc extends UseCaseFromDef<
  typeof ListStreamsUcDef,
  StreamDeps,
  undefined,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListStreamsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(filter: Input, _: undefined, __: UnitOfWork) {
    const { polis, streams } = this.resolve;
    const found = await streams.findAll(filter);
    return ok(
      found.map((stream) => ({
        ...stream.view(),
        polisId: new DerivedPolisIds(polis.id, stream.uuid).polisId,
      })),
    );
  }
}
