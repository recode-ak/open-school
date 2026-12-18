import {
  GetGroupInviteUcDef,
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

type Input = ParsedInputOf<typeof GetGroupInviteUcDef>;

/**
 * Ссылка школы на группу студентов: основание у вызывающего есть —
 * ссылка порта школы, иначе пусто. Основания считает `GroupBasesDqs` по
 * записям самого вызывающего, его ролям и решению организатора о его заявке;
 * ничего не пишет.
 */
export class GetGroupInviteUc extends UseCaseFromDef<
  typeof GetGroupInviteUcDef,
  StreamDeps,
  PersonBasis,
  StreamUser
> {
  constructor(deps: StreamDeps, module: typeof StreamModuleDef) {
    super(GetGroupInviteUcDef, deps, module);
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
    if (!new GroupBasesDqs(records, facts).hasBasis()) return ok({});
    const inviteUrl = this.resolve.school.groupInviteUrl();
    return ok(inviteUrl === undefined ? {} : { inviteUrl });
  }
}
