/**
 * Контракт модуля user: агрегат `UserAr`, `UserView` (учётная запись) и
 * `UserPublicView` (для чужих глаз) — без номера и ника Telegram, Def UC, ошибки,
 * правило имени. Ролей в модуле нет: их ведёт приложение.
 */
export { GetMyAccountUcDef } from './user/uc/get-my-account.uc';
export {
  GetTelegramAddressesUcDef,
  type TelegramAddresses,
} from './user/uc/get-telegram-addresses.uc';
export { GetTelegramNicksUcDef } from './user/uc/get-telegram-nicks.uc';
export { GetUserUcDef } from './user/uc/get-user.uc';
export { GetUserAccountUcDef } from './user/uc/get-user-account.uc';
export { GetUserByTelegramIdUcDef } from './user/uc/get-user-by-telegram-id.uc';
export { GetUsersByIdsUcDef } from './user/uc/get-users-by-ids.uc';
export { RegisterByTelegramUcDef } from './user/uc/register-by-telegram.uc';
export { RenameUserUcDef } from './user/uc/rename-user.uc';
export { SetTimeZoneUcDef } from './user/uc/set-time-zone.uc';
export { SyncNickUcDef } from './user/uc/sync-nick.uc';
export type { UserPublicView, UserView } from './user/user.ar';
/** Агрегат пользователя — операциям `backend/user`. */
export { UserAr } from './user/user.ar';
export { UserErrors } from './user/user.errors';
/**
 * Правило имени: схема сырого имени (скрипт приведения записей) и имя по
 * умолчанию (регистрация, экран профиля).
 */
export { USER_NAME_DEFAULT, UserName } from './user/user-name';
export { UserModuleDef } from './user.module';
