import {
  GetMeUcDef,
  type MemberModuleDef,
  type MemberSubject,
} from '@o-scl/domain/member';
import { type Caller, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { MemberDeps } from '../../member.module';

/** Роли — ответы субъекта вызова; хранилище не читается. */
export class GetMeUc extends UseCaseFromDef<
  typeof GetMeUcDef,
  MemberDeps,
  undefined,
  MemberSubject
> {
  constructor(deps: MemberDeps, module: typeof MemberModuleDef) {
    super(GetMeUcDef, deps, module);
  }

  protected async load() {
    return ok(undefined);
  }

  protected async execute(
    _input: ParsedInputOf<typeof GetMeUcDef>,
    _loaded: undefined,
    _uow: UnitOfWork,
    caller: Caller<MemberSubject>,
  ) {
    const me = this.subject(caller);
    return ok({
      userId: me.uuid,
      roles: [
        ...(me.isModerator() ? (['MODERATOR'] as const) : []),
        ...(me.isAuthor() ? (['AUTHOR'] as const) : []),
        ...(me.isSchoolMentor() ? (['MENTOR'] as const) : []),
        ...(me.isSchoolOrganizer() ? (['ORGANIZER'] as const) : []),
      ],
    });
  }
}
