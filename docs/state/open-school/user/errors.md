<!-- dmg-core docs gen — не править -->

# Ошибки — [Пользователи](index.md)

Связь «Перехватывает ошибку» — у экрана или действия уведомления свой ответ на этот отказ; без неё человек видит текст ошибки. Граф не знает доступности действий: отказ без перехвата может до человека не дойти — действие скрыто или недоступно (код экрана).

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="user/USER_NOT_FOUND"></a>Пользователь не найден `open-school/user/user/USER_NOT_FOUND` | Пользователя с таким идентификатором нет. | kind: not_found; payload: { uuid: string (uuid) — Идентификатор пользователя } | ← Отказывает ошибкой: [Выдать роль платформы](../member/grantRole.md), [Снять роль платформы](../member/revokeRole.md), [Моя учётная запись](getMyAccount.md), [Получить пользователя](getUser.md), [Учётная запись пользователя](getUserAccount.md), [Назначить администратором](grantAdmin.md), [Сменить имя](renameUser.md), [Снять администратора](revokeAdmin.md), [Сменить часовую зону](setTimeZone.md), [Сверить ник](syncNick.md) |
| <a id="user/USER_TELEGRAM_NOT_FOUND"></a>Пользователь не найден `open-school/user/user/USER_TELEGRAM_NOT_FOUND` | Человека с таким номером Telegram нет: боту он ещё не писал. Для входа это гость. | kind: not_found; payload: { telegramId: integer — telegramId пользователя } | ← Отказывает ошибкой: [Найти пользователя по Telegram ID](getUserByTelegramId.md) |
