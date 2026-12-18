import {
  GetGroupStandingUcDef,
  GroupBasesDqs,
  type StreamModuleDef,
} from '@o-scl/domain/stream';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { StreamDeps, StreamUser } from '../../stream.module';
import {
  GroupFactsCollector,
  type PersonBasis,
} from '../group-facts.collector';

type Input = ParsedInputOf<typeof GetGroupStandingUcDef>;

/**
 * Основание вызывающего остаться в группе студентов: считает `GroupBasesDqs`
 * по записям самого вызывающего, его ролям и решению организатора о его
 * заявке — тот же сбор, что у ссылки в группу (`GetGroupInviteUc`); ничего
 * не пишет.
 */
export class GetGroupStandingUc extends UseCaseFromDef<
  typeof GetGroupStandingUcDef,
  StreamDeps,
  PersonBasis,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetGroupStandingUcDef, deps, module);
  }

  protected async load(_: Input, caller: Caller<StreamUser>) {
    return ok(
      await new GroupFactsCollector(this.resolve).ofPerson(
        this.subject(caller).uuid,
      ),
    );
  }

  protected async execute(
    _: Input,
    { records, facts }: PersonBasis,
    __: UnitOfWork,
  ) {
    return ok({ hasBasis: new GroupBasesDqs(records, facts).hasBasis() });
  }
}
