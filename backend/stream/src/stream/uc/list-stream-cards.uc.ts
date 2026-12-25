import {
  ListStreamCardsUcDef,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';

type Input = ParsedInputOf<typeof ListStreamCardsUcDef>;

export class ListStreamCardsUc extends UseCaseFromDef<
  typeof ListStreamCardsUcDef,
  StreamDeps,
  undefined,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(ListStreamCardsUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(filter: Input, _: undefined, __: UnitOfWork) {
    const streams = await this.resolve.streams.findAll(filter);
    return ok(streams.map((stream) => stream.card()));
  }
}
