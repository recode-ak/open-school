import {
  MemberAr,
  type MemberModuleDef,
  type MemberSubject,
  RevokeRoleUcDef,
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

type Input = ParsedInputOf<typeof RevokeRoleUcDef>;

/** Запись участника, если она заведена. */
type Loaded = { readonly known?: MemberAr | undefined };

/** Снятие роли: записи участника нет — ответ без ролей, запись не заводится. */
export class RevokeRoleUc extends UseCaseFromDef<
  typeof RevokeRoleUcDef,
  MemberDeps,
  Loaded,
  MemberSubject
> {
  constructor(deps: MemberDeps, module: typeof MemberModuleDef) {
    super(RevokeRoleUcDef, deps, module);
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
    if (known === undefined) {
      const absent = MemberAr.create({ uuid: userId }, this.now());
      return absent.ok ? ok(absent.value.view()) : absent;
    }
    const revoked = known.revokeRole(role, this.now());
    if (!revoked.ok) return revoked;
    uow.register(known, this.resolve.members);
    return ok(known.view());
  }
}
