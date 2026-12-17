<!-- dmg-core docs gen — не править -->

# Организаторы школы

Вид: UC (`useCase`) · id: `open-school/stream/listSchoolOrganizers`

Организаторы школы — получатели уведомлений о заявках в группу студентов и о посторонних в ней.

Код: `platform/domain/src/stream/group-participant/uc/list-school-organizers.uc.ts`, `backend/stream/src/group-participant/uc/list-school-organizers.uc.ts`

## Связи

- → Работает с агрегатом: [Участник группы студентов школы](group-participant.md)
- ← Получатели из UC: [Пора пересмотреть выпускников](../../openSchoolUi/streams/alumniReviewDue.md), [Заявка в группу ждёт 3 дня](../../openSchoolUi/streams/groupJoinRequestLingeringReminder.md), [Группу студентов нужно настроить](../../openSchoolUi/streams/studentGroupSetup.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор организатора школы |
