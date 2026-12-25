<!-- dmg-core docs gen — не править -->

# Участник группы студентов школы

Вид: Агрегат (`aggregate`) · id: `open-school/stream/group-participant`

Участие человека в группе студентов школы: заявка на вход и вход без основания.

Код: `platform/domain/src/stream/group-participant/group-participant.ar.ts`

## Связи

- ← Работает с агрегатом: [Принять вступление в группу студентов](acceptGroupJoin.md), [Принять выход из группы студентов](acceptOutsiderLeave.md), [Одобрить заявку на вход в группу](approveJoinRequest.md), [Отклонить заявку на вход в группу](declineJoinRequest.md), [Исключить постороннего из группы](excludeOutsider.md), [Ссылка в группу студентов](getGroupInvite.md), [Заявка на вход в группу](getGroupJoinRequest.md), [Участник без основания](getGroupOutsider.md), [Ссылка в группу с заявкой](getGroupRequestLink.md), [Основание остаться в группе студентов](getGroupStanding.md), [Оставить участника без основания](keepOutsider.md), [Участники без основания](listGroupOutsiders.md), [Кого пустить в группу по одобренной заявке](listJoinApprovals.md), [Кого убрать из ожидающих по отклонённой заявке](listJoinDeclines.md), [Кого вывести из группы по исключению постороннего](listOutsiderExclusions.md), [Организаторы школы](listSchoolOrganizers.md), [Сказать о долгой заявке в группу](index.md#noticeLingeringRequests), [Заявка на вход в группу студентов](requestGroupJoin.md), [Сверить задачи организаторов](index.md#syncOrganizerTasks)

## Состав

| Вид | Узлов |
|---|---|
| [Событие](events.md) | 8 |
| [Ошибка](errors.md) | 4 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `request` | object (поля — в Def, отпечаток 4cc6) | нет | Заявка на вход в группу студентов школы |
| `outsider` | object (поля — в Def, отпечаток ce31) | нет | Вход в группу студентов школы без основания |
