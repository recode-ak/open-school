// DMG-модуль пользователей: учётные записи, адреса Telegram.
import { UserModuleDef } from '@o-scl/domain/user/contract';
import type { Identified } from 'dmg-core';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import { GetMyAccountUc } from './user/uc/get-my-account.uc';
import { GetTelegramAddressesUc } from './user/uc/get-telegram-addresses.uc';
import { GetTelegramNicksUc } from './user/uc/get-telegram-nicks.uc';
import { GetUserUc } from './user/uc/get-user.uc';
import { GetUserAccountUc } from './user/uc/get-user-account.uc';
import { GetUserByTelegramIdUc } from './user/uc/get-user-by-telegram-id.uc';
import { GetUsersByIdsUc } from './user/uc/get-users-by-ids.uc';
import { RegisterByTelegramUc } from './user/uc/register-by-telegram.uc';
import { RenameUserUc } from './user/uc/rename-user.uc';
import { SetTimeZoneUc } from './user/uc/set-time-zone.uc';
import { SyncNickUc } from './user/uc/sync-nick.uc';
import type { UserRepo } from './user/user.repo';

/** Резолвер модуля пользователей: платформа и репозиторий пользователей. */
export type UserDeps = ModuleDeps & {
  readonly users: UserRepo;
};

/**
 * Карта «Def → класс» модуля пользователей (API-05). От субъекта приложения
 * нужен только uuid: ролей модуль не спрашивает.
 */
export const userModuleMap = {
  useCases: {
    getTelegramAddresses: GetTelegramAddressesUc,
    getTelegramNicks: GetTelegramNicksUc,
    getMyAccount: GetMyAccountUc,
    getUser: GetUserUc,
    getUserAccount: GetUserAccountUc,
    getUserByTelegramId: GetUserByTelegramIdUc,
    getUsersByIds: GetUsersByIdsUc,
    registerByTelegram: RegisterByTelegramUc,
    renameUser: RenameUserUc,
    setTimeZone: SetTimeZoneUc,
    syncNick: SyncNickUc,
  },
  reactions: {},
  jobs: {},
} satisfies ModuleMap<typeof UserModuleDef, UserDeps, Identified>;

/**
 * DMG-модуль пользователей — владелец UC контракта; фасад для других
 * модулей — `new ModuleFacade(createUserModule(deps))` (D-43).
 */
export function createUserModule(deps: UserDeps) {
  return new ModuleFromDef<typeof UserModuleDef, UserDeps, Identified>(
    UserModuleDef,
    userModuleMap,
    deps,
  );
}
