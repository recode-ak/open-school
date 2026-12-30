<!-- dmg-core docs gen — не править -->

# Мои желания

Вид: UC (`useCase`) · id: `open-school/wish/listUserWishes` · открыт человеку

Все желания вызывающего пользователя: любые статусы, курсы и модули.

Код: `platform/domain/src/wish/wish/uc/list-user-wishes.uc.ts`, `backend/wish/src/wish/uc/list-user-wishes.uc.ts`

## Связи

- → Работает с агрегатом: [Желание](wish.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Карточка курса](../../openSchoolUi/courses/courseCard.md), [Желание пройти курс](../../openSchoolUi/courses/courseWish.md), [Желание пройти модуль](../../openSchoolUi/courses/moduleWish.md), [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `target` | object \| object (поля — в Def, отпечаток 3ab9) | да | Цель желания |
| `status` | "expressed" \| "pending" \| "confirmed" \| "cancelled" \| "abandoned" \| "fulfilled" | да | Статус желания |
| `invitedStreamIds` | string (uuid)[] | нет | Потоки, на которые желающий уже приглашён |
| `chosenAfterStreamId` | string (uuid) | нет | Желание создано выбором «что дальше» выпускника этого потока; нет — выражено самим |
| `roundId` | string (uuid) | нет | Каким кругом polis задана анкета; нет — анкеты не было или она начата до переноса в polis |
| `remindedAt` | integer | нет | Когда напомнили об анкете через сутки молчания |
| `remindedAgainAt` | integer | нет | Когда напомнили об анкете через неделю молчания |
