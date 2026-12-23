/**
 * Контракт модуля user — тот же, что у пакета `open-users`: шесть операций, один
 * вид человека, ошибки, правило имени. Ролей в модуле нет: их ведёт приложение.
 */
export { GetUserByTelegramIdUcDef } from './user/uc/get-user-by-telegram-id.uc';
export { GetUsersByIdsUcDef } from './user/uc/get-users-by-ids.uc';
export { RegisterByTelegramUcDef } from './user/uc/register-by-telegram.uc';
export { RenameUserUcDef } from './user/uc/rename-user.uc';
export { SetTimeZoneUcDef } from './user/uc/set-time-zone.uc';
export { SyncNickUcDef } from './user/uc/sync-nick.uc';
export type { UserView } from './user/user.ar';
export { UserErrors } from './user/user.errors';
/**
 * Правило имени: схема сырого имени (скрипт приведения записей) и имя по
 * умолчанию (регистрация, экран профиля).
 */
export { USER_NAME_DEFAULT, UserName } from './user/user-name';
export { UserModuleDef } from './user.module';
