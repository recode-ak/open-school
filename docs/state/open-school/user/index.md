<!-- dmg-core docs gen — не править -->

# Пользователи

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/user`

Учётные записи пользователей: кто этот человек и как он входит.

Код: `platform/domain/src/user/user.module.ts`, `backend/user/src/user.module.ts`

## Связи

- ← Зависит от: [Участник Open School](../member/index.md), [Взаимные проверки](../peer-review/index.md), [Желания](../wish/index.md)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 1 |
| UC | 11 |
| [Ошибка](errors.md) | 2 |

## Агрегат

| Узел | Описание | Свойства |
|---|---|---|
| [Пользователь](user.md) `user` | Учётная запись пользователя: профиль и вход через Telegram. |  |

## UC

| Узел | Описание | Свойства |
|---|---|---|
| [Моя учётная запись](getMyAccount.md) `getMyAccount` | Человек читает свою учётную запись: имя, часовую зону — без номера и ника Telegram. | type: query; callers: user |
| [Адреса Telegram пользователей](getTelegramAddresses.md) `getTelegramAddresses` | У каких из переданных пользователей известен telegramId, и каков он, — для других модулей. | type: query; callers: system |
| [Ники Telegram пользователей](getTelegramNicks.md) `getTelegramNicks` | Ники тех из переданных пользователей, у кого они есть, — чтобы написать человеку в Telegram; порядок — как во входе. | type: query; callers: user |
| [Получить пользователя](getUser.md) `getUser` | Публичный профиль пользователя по UUID — без номера и ника Telegram и зоны; нет пользователя — USER_NOT_FOUND. | type: query; callers: guest, user, system |
| [Учётная запись пользователя](getUserAccount.md) `getUserAccount` | Учётная запись пользователя по UUID — для системы; нет пользователя — USER_NOT_FOUND. | type: query; callers: system |
| [Найти пользователя по Telegram ID](getUserByTelegramId.md) `getUserByTelegramId` | Учётная запись пользователя по telegramId и его ник — для системы; нет пользователя — USER_TELEGRAM_NOT_FOUND. | type: query; callers: system |
| [Пользователи по списку UUID](getUsersByIds.md) `getUsersByIds` | Публичные профили пользователей одним запросом; ненайденные пропускаются, порядок — как во входе. | type: query; callers: guest, user, system |
| [Зарегистрировать по Telegram](registerByTelegram.md) `registerByTelegram` | Человек с этим telegramId: заведён — он же, без изменений; нет — новый с именем из Telegram (непригодное или пустое — «Без имени») и необязательным ником. | type: command; callers: system |
| [Сменить имя](renameUser.md) `renameUser` | Человек задаёт своё имя: вход очищается и проверяется правилом имени, источник имени становится «задано человеком». То же имя, уже заданное человеком, состояние не меняет. | type: command; callers: user |
| [Сменить часовую зону](setTimeZone.md) `setTimeZone` | Человек задаёт свою часовую зону или сбрасывает её к зоне школы; та же зона состояние не меняет. | type: command; callers: user |
| [Сверить ник](syncNick.md) `syncNick` | Записывает ник человека из Telegram: края обрезаются, пустой или отсутствующий снимает ник; тот же ник состояние не меняет. | type: command; callers: user |
