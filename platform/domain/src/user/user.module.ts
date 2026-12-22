import { ModuleDef } from 'dmg-core';
import { AddRoleToUserUcDef } from './user/uc/add-role-to-user.uc';
import { GetMyAccountUcDef } from './user/uc/get-my-account.uc';
import { GetTelegramAddressesUcDef } from './user/uc/get-telegram-addresses.uc';
import { GetTelegramNicksUcDef } from './user/uc/get-telegram-nicks.uc';
import { GetUserUcDef } from './user/uc/get-user.uc';
import { GetUserAccountUcDef } from './user/uc/get-user-account.uc';
import { GetUserByTelegramIdUcDef } from './user/uc/get-user-by-telegram-id.uc';
import { GetUsersByIdsUcDef } from './user/uc/get-users-by-ids.uc';
import { GrantAdminUcDef } from './user/uc/grant-admin.uc';
import { ListUsersUcDef } from './user/uc/list-users.uc';
import { RegisterByTelegramUcDef } from './user/uc/register-by-telegram.uc';
import { RemoveRoleFromUserUcDef } from './user/uc/remove-role-from-user.uc';
import { RenameUserUcDef } from './user/uc/rename-user.uc';
import { RevokeAdminUcDef } from './user/uc/revoke-admin.uc';
import { SetDirectChannelUcDef } from './user/uc/set-direct-channel.uc';
import { SetTimeZoneUcDef } from './user/uc/set-time-zone.uc';
import { SyncNickUcDef } from './user/uc/sync-nick.uc';
import { UserArDef } from './user/user.ar';

/**
 * Модуль пользователей: UC на Def, репозиторий сборки — `<dbDir>/users/users.json`.
 * Субъект операций — форма `UserSubject`.
 */
export const UserModuleDef = ModuleDef.define({
  name: 'user',
  label: 'Пользователи',
  description: 'Учётные записи пользователей школы и их роли.',
  dependsOn: [],
  aggregates: [UserArDef],
  useCases: [
    AddRoleToUserUcDef,
    GetTelegramAddressesUcDef,
    GetTelegramNicksUcDef,
    GetMyAccountUcDef,
    GetUserUcDef,
    GetUserAccountUcDef,
    GetUserByTelegramIdUcDef,
    GetUsersByIdsUcDef,
    GrantAdminUcDef,
    ListUsersUcDef,
    RegisterByTelegramUcDef,
    RemoveRoleFromUserUcDef,
    RenameUserUcDef,
    RevokeAdminUcDef,
    SetDirectChannelUcDef,
    SetTimeZoneUcDef,
    SyncNickUcDef,
  ],
  reactions: [],
  jobs: [],
});
