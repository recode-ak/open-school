<!-- dmg-core docs gen — не править -->

# Пользователь

Вид: Агрегат (`aggregate`) · id: `open-school/user/user`

Учётная запись пользователя: профиль, вход через Telegram и признак администратора.

Код: `platform/domain/src/user/user/user.ar.ts`

## Связи

- ← Работает с агрегатом: [Моя учётная запись](getMyAccount.md), [Адреса Telegram пользователей](getTelegramAddresses.md), [Ники Telegram пользователей](getTelegramNicks.md), [Получить пользователя](getUser.md), [Учётная запись пользователя](getUserAccount.md), [Найти пользователя по Telegram ID](getUserByTelegramId.md), [Пользователи по списку UUID](getUsersByIds.md), [Назначить администратором](grantAdmin.md), [Список пользователей](listUsers.md), [Зарегистрировать по Telegram](registerByTelegram.md), [Сменить имя](renameUser.md), [Снять администратора](revokeAdmin.md), [Сменить часовую зону](setTimeZone.md), [Сверить ник](syncNick.md)

## Состав

| Вид | Узлов |
|---|---|
| [Ошибка](errors.md) | 2 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `name` | string | да | Имя пользователя |
| `telegramId` | integer | да | telegramId пользователя |
| `admin` | true | нет | Администратор платформы; нет поля — не администратор |
| `nick` | string | нет | Ник в Telegram |
| `timeZone` | string | нет | Часовая зона (имя IANA) |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
