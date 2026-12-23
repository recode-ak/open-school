import {
  GetMemberUcDef,
  type MemberAr,
  MemberErrors,
  type MemberModuleDef,
} from '@o-scl/domain/member';
import { type Identified, ok } from 'dmg-core';
import { type ParsedInputOf, UseCaseFromDef } from 'dmg-core/app';
import type { MemberDeps } from '../../member.module';

type Input = ParsedInputOf<typeof GetMemberUcDef>;

/** Загруженное — контекст ответа и источник `MEMBER_NOT_FOUND`. */
type Loaded = { readonly member: MemberAr };

/** Участник по uuid человека — системе (резолвер `Caller`). */
export class GetMemberUc extends UseCaseFromDef<
  typeof GetMemberUcDef,
  MemberDeps,
  Loaded,
  Identified
> {
  constructor(deps: MemberDeps, module: typeof MemberModuleDef) {
    super(GetMemberUcDef, deps, module);
  }

  protected async load({ uuid }: Input) {
    const member = await this.resolve.members.findById(uuid);
    return member ? ok({ member }) : MemberErrors.NOT_FOUND.err({ uuid });
  }

  protected async execute(_: Input, { member }: Loaded) {
    return ok(member.view());
  }
}
