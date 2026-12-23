import { ModuleDef } from 'dmg-core';
import { GetUserByTelegramIdUcDef } from './user/uc/get-user-by-telegram-id.uc';
import { GetUsersByIdsUcDef } from './user/uc/get-users-by-ids.uc';
import { RegisterByTelegramUcDef } from './user/uc/register-by-telegram.uc';
import { RenameUserUcDef } from './user/uc/rename-user.uc';
import { SetTimeZoneUcDef } from './user/uc/set-time-zone.uc';
import { SyncNickUcDef } from './user/uc/sync-nick.uc';
import { UserArDef } from './user/user.ar';

/**
 * Модуль пользователей: UC на Def, репозиторий сборки — `<dbDir>/users/users.json`.
 * Ролей в модуле нет: права решает приложение (`member`).
 */
export const UserModuleDef = ModuleDef.define({
  name: 'user',
  label: 'Пользователи',
  description:
    'Кто этот человек: uuid, имя, Telegram, часовой пояс. Ролей и прав здесь нет — их ведёт приложение.',
  dependsOn: [],
  aggregates: [UserArDef],
  useCases: [
    GetUsersByIdsUcDef,
    GetUserByTelegramIdUcDef,
    RegisterByTelegramUcDef,
    RenameUserUcDef,
    SetTimeZoneUcDef,
    SyncNickUcDef,
  ],
  reactions: [],
  jobs: [],
});
