<!-- dmg-core docs gen — не править -->

# Пользователи

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/user`

Учётные записи пользователей школы и их роли.

Код: `platform/domain/src/user/user.module.ts`, `backend/user/src/user.module.ts`

## Связи

- ← Зависит от: [Участник Open School](../member/index.md), [Взаимные проверки](../peer-review/index.md), [Желания](../wish/index.md)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 1 |
| UC | 17 |
| [Ошибка](errors.md) | 1 |

## Агрегат

| Узел | Описание | Свойства |
|---|---|---|
| [Пользователь](user.md) `user` | Учётная запись пользователя школы: профиль и роли. |  |

## UC

| Узел | Описание | Свойства |
|---|---|---|
| [Добавить роль пользователю](addRoleToUser.md) `addRoleToUser` | Добавляет роль пользователю; роль уже есть — состояние не меняется. | type: command; callers: user |
| [Моя учётная запись](getMyAccount.md) `getMyAccount` | Человек читает свою учётную запись: имя, часовую зону, роли — без номера и ника Telegram. | type: query; callers: user |
| [Адреса Telegram пользователей](getTelegramAddresses.md) `getTelegramAddresses` | У каких из переданных пользователей известен telegramId, и каков он, — для других модулей. | type: query; callers: system |
| [Ники Telegram пользователей](getTelegramNicks.md) `getTelegramNicks` | Ники тех из переданных пользователей, у кого они есть, — чтобы написать человеку в Telegram; порядок — как во входе. | type: query; callers: user |
| [Получить пользователя](getUser.md) `getUser` | Публичный профиль пользователя по UUID — без номера и ника Telegram, ролей и зоны; нет пользователя — USER_NOT_FOUND. | type: query; callers: guest, user, system |
| [Учётная запись пользователя](getUserAccount.md) `getUserAccount` | Учётная запись пользователя по UUID — для системы; нет пользователя — USER_NOT_FOUND. | type: query; callers: system |
| [Найти пользователя по Telegram ID](getUserByTelegramId.md) `getUserByTelegramId` | Учётная запись пользователя по telegramId и его ник — для системы; нет пользователя — USER_NOT_FOUND. | type: query; callers: system |
| [Пользователи по списку UUID](getUsersByIds.md) `getUsersByIds` | Публичные профили пользователей одним запросом; ненайденные пропускаются, порядок — как во входе. | type: query; callers: guest, user, system |
| [Назначить администратором](grantAdmin.md) `grantAdmin` | Делает человека администратором платформы; уже администратор — состояние не меняется. | type: command; callers: user |
| [Список пользователей](listUsers.md) `listUsers` | Пользователи с фильтрами по роли и имени, сортировкой и лимитом; по умолчанию — 20 последних созданных. | type: query; callers: user |
| [Зарегистрировать по Telegram](registerByTelegram.md) `registerByTelegram` | Человек с этим telegramId: заведён — он же, без изменений; нет — новый с ролью GUEST, именем из Telegram (непригодное или пустое — «Без имени»), необязательным ником и открытым личным каналом бота. | type: command; callers: system |
| [Снять роль у пользователя](removeRoleFromUser.md) `removeRoleFromUser` | Снимает роль у пользователя; без ролей он остаётся гостем, отсутствующая роль состояние не меняет. | type: command; callers: user |
| [Сменить имя](renameUser.md) `renameUser` | Человек задаёт своё имя: вход очищается и проверяется правилом имени, источник имени становится «задано человеком». То же имя, уже заданное человеком, состояние не меняет. | type: command; callers: user |
| [Снять администратора](revokeAdmin.md) `revokeAdmin` | Снимает у человека права администратора платформы; не администратор — состояние не меняется. | type: command; callers: user |
| [Отметить личный канал](setDirectChannel.md) `setDirectChannel` | Записывает, можно ли писать человеку в личку бота: open — написал боту, blocked — заблокировал бота или не открыл новый бот после переезда; тот же признак состояние не меняет. | type: command; callers: user |
| [Сменить часовую зону](setTimeZone.md) `setTimeZone` | Человек задаёт свою часовую зону или сбрасывает её к зоне школы; та же зона состояние не меняет. | type: command; callers: user |
| [Сверить ник](syncNick.md) `syncNick` | Записывает ник человека из Telegram: края обрезаются, пустой или отсутствующий снимает ник; тот же ник состояние не меняет. | type: command; callers: user |
