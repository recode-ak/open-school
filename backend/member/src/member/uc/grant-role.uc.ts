import {
  GrantRoleUcDef,
  MemberAr,
  type MemberModuleDef,
  type MemberSubject,
} from '@o-scl/domain/member';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type Trace,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { MemberDeps } from '../../member.module';
import { KnownPerson } from '../known-person';

type Input = ParsedInputOf<typeof GrantRoleUcDef>;

/** Запись участника, если она заведена. */
type Loaded = { readonly known?: MemberAr | undefined };

/** Выдача роли: записи участника нет — заводится вместе с ролью. */
export class GrantRoleUc extends UseCaseFromDef<
  typeof GrantRoleUcDef,
  MemberDeps,
  Loaded,
  MemberSubject
> {
  constructor(deps: MemberDeps, module: typeof MemberModuleDef) {
    super(GrantRoleUcDef, deps, module);
  }

  protected async load({ userId }: Input) {
    return ok({ known: await this.resolve.members.findById(userId) });
  }

  /** Есть ли такой человек — после права: ответ нужен только отказом. */
  protected override async fetch(
    { userId }: Input,
    _loaded: Loaded,
    caller: Caller<MemberSubject>,
    trace: Trace,
  ) {
    const found = await this.call(
      GetUsersByIdsUcDef,
      { userIds: [userId] },
      caller,
      trace,
    );
    return found.ok ? KnownPerson.of(userId, found.value) : found;
  }

  protected async execute(
    { userId, role }: Input,
    { known }: Loaded,
    uow: UnitOfWork,
  ) {
    const member =
      known === undefined
        ? MemberAr.create({ uuid: userId }, this.now())
        : ok(known);
    if (!member.ok) return member;
    const granted = member.value.grantRole(role, this.now());
    if (!granted.ok) return granted;
    uow.register(member.value, this.resolve.members);
    return ok(member.value.view());
  }
}
