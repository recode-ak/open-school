<!-- dmg-core docs gen — не править -->

# Студент покинул учёбу

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentLeft`

Ментору потока сообщают, что студент покинул учёбу по собственному желанию.

Код: `platform/ui/src/streams/manage-stream/student-left.notification.ts`, `frontend/streams/logic/src/manage-stream/student-left.ncode.ts`, `frontend/streams/chat/src/manage-stream/student-left.view.ts`

## Получатели

выход UC [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md) (ребро `recipients`), вход: `cause` ← payload `cause`, `streamId` ← payload `streamId`, `userId` ← payload `userId`, `who` ← payload `who`; поля выхода `mentorId`

## Связи

- → Ведёт на экран: [Карточка потока](streamCard.md)
- → Уведомляется событием: [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: left, noName

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | да | Название потока |
