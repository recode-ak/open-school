import {
  RegisterByTelegramUcDef,
  UserAr,
  type UserModuleDef,
} from '@o-scl/domain/user/contract';
import { type Identified, ok } from 'dmg-core';
import {
  type ParsedInputOf,
  type UnitOfWork,
  UseCaseFromDef,
} from 'dmg-core/app';
import type { UserDeps } from '../../user.module';

type Input = ParsedInputOf<typeof RegisterByTelegramUcDef>;

/** Человек с этим telegramId, если он уже заведён. */
type Loaded = { readonly known?: UserAr };

/**
 * Одновременный второй вызов, не увидевший первого, отказывает на записи
 * (`UserJsonRepo.write`) — `VERSION_CONFLICT`; повтор вернёт того же человека.
 */
export class RegisterByTelegramUc extends UseCaseFromDef<
  typeof RegisterByTelegramUcDef,
  UserDeps,
  Loaded,
  Identified
> {
  constructor(deps: UserDeps, module: typeof UserModuleDef) {
    super(RegisterByTelegramUcDef, deps, module);
  }

  protected async load({ telegramId }: Input) {
    const known = await this.resolve.users.findByTelegramId(telegramId);
    return ok({ known });
  }

  protected async execute(
    { telegramId, name, nick }: Input,
    { known }: Loaded,
    uow: UnitOfWork,
  ) {
    if (known !== undefined) return ok(known.view());
    const created = UserAr.create(
      { uuid: crypto.randomUUID(), name, telegramId, nick },
      this.now(),
    );
    if (!created.ok) return created;
    uow.register(created.value, this.resolve.users);
    return ok(created.value.view());
  }
}
