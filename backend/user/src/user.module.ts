// DMG-модуль пользователей: учётные записи, роли, адреса Telegram.
import { UserModuleDef, type UserSubject } from '@o-scl/domain/user/contract';
import { type ModuleDeps, ModuleFromDef, type ModuleMap } from 'dmg-core/app';
import { AddRoleToUserUc } from './user/uc/add-role-to-user.uc';
import { GetMyAccountUc } from './user/uc/get-my-account.uc';
import { GetTelegramAddressesUc } from './user/uc/get-telegram-addresses.uc';
import { GetTelegramNicksUc } from './user/uc/get-telegram-nicks.uc';
import { GetUserUc } from './user/uc/get-user.uc';
import { GetUserAccountUc } from './user/uc/get-user-account.uc';
import { GetUserByTelegramIdUc } from './user/uc/get-user-by-telegram-id.uc';
import { GetUsersByIdsUc } from './user/uc/get-users-by-ids.uc';
import { GrantAdminUc } from './user/uc/grant-admin.uc';
import { ListUsersUc } from './user/uc/list-users.uc';
import { RegisterByTelegramUc } from './user/uc/register-by-telegram.uc';
import { RemoveRoleFromUserUc } from './user/uc/remove-role-from-user.uc';
import { RenameUserUc } from './user/uc/rename-user.uc';
import { RevokeAdminUc } from './user/uc/revoke-admin.uc';
import { SetDirectChannelUc } from './user/uc/set-direct-channel.uc';
import { SetTimeZoneUc } from './user/uc/set-time-zone.uc';
import { SyncNickUc } from './user/uc/sync-nick.uc';
import type { UserRepo } from './user/user.repo';

/** Резолвер модуля пользователей: платформа и репозиторий пользователей. */
export type UserDeps = ModuleDeps & {
  readonly users: UserRepo;
};

/**
 * Карта «Def → класс» модуля пользователей (API-05): субъект приложения —
 * `UserSubject`: его Policy ролей читает `isAdmin`.
 */
export const userModuleMap = {
  useCases: {
    addRoleToUser: AddRoleToUserUc,
    getTelegramAddresses: GetTelegramAddressesUc,
    getTelegramNicks: GetTelegramNicksUc,
    getMyAccount: GetMyAccountUc,
    getUser: GetUserUc,
    getUserAccount: GetUserAccountUc,
    getUserByTelegramId: GetUserByTelegramIdUc,
    getUsersByIds: GetUsersByIdsUc,
    grantAdmin: GrantAdminUc,
    listUsers: ListUsersUc,
    registerByTelegram: RegisterByTelegramUc,
    removeRoleFromUser: RemoveRoleFromUserUc,
    renameUser: RenameUserUc,
    revokeAdmin: RevokeAdminUc,
    setDirectChannel: SetDirectChannelUc,
    setTimeZone: SetTimeZoneUc,
    syncNick: SyncNickUc,
  },
  reactions: {},
  jobs: {},
} satisfies ModuleMap<typeof UserModuleDef, UserDeps, UserSubject>;

/**
 * DMG-модуль пользователей — владелец UC контракта; фасад для других
 * модулей — `new ModuleFacade(createUserModule(deps))` (D-43).
 */
export function createUserModule(deps: UserDeps) {
  return new ModuleFromDef<typeof UserModuleDef, UserDeps, UserSubject>(
    UserModuleDef,
    userModuleMap,
    deps,
  );
}
