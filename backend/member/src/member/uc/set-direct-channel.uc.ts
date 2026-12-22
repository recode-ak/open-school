import {
  MemberAr,
  type MemberModuleDef,
  SetDirectChannelUcDef,
} from '@o-scl/domain/member';
import { type Caller, type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { MemberDeps } from '../../member.module';

type Input = ParsedInputOf<typeof SetDirectChannelUcDef>;

type Loaded = { readonly member: MemberAr };

/**
 * Личка бота от самого человека: кто — из вызова. Первая запись участника двумя
 * вызовами разом — у второго `VERSION_CONFLICT`.
 */
export class SetDirectChannelUc extends UseCaseFromDef<
  typeof SetDirectChannelUcDef,
  MemberDeps,
  Loaded,
  Identified
> {
  constructor(deps: MemberDeps, module: typeof MemberModuleDef) {
    super(SetDirectChannelUcDef, deps, module);
  }

  /** Запись человека: есть — она, нет — новая. */
  protected async load(_: Input, caller: Caller<Identified>) {
    const { uuid } = this.subject(caller);
    const known = await this.resolve.members.findById(uuid);
    if (known !== undefined) return ok({ member: known });
    const created = MemberAr.create({ uuid }, this.now());
    return created.ok ? ok({ member: created.value }) : created;
  }

  protected async execute(
    { directChannel }: Input,
    { member }: Loaded,
    uow: UnitOfWork,
  ) {
    const set = member.setDirectChannel(directChannel, this.now());
    if (!set.ok) return set;
    uow.register(member, this.resolve.members);
    return ok({});
  }
}
