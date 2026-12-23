<!-- dmg-core docs gen — не править -->

# Студент покинул группу

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentGroupLeft`

Ментору потока и организаторам школы сообщают, что студент вышел из группы студентов школы: имя студента, название потока и ссылка на карточку потока.

Код: `platform/ui/src/streams/manage-stream/student-group-left.notification.ts`, `frontend/streams/logic/src/manage-stream/student-group-left.ncode.ts`, `frontend/streams/chat/src/manage-stream/student-group-left.view.ts`

## Получатели

выход UC [Получатели групповых уведомлений потока](../../open-school/stream/listStreamGroupRecipients.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `userId`

## Связи

- → Ведёт на экран: [Карточка потока](streamCard.md)
- → Уведомляется событием: [Студент ушёл из группы студентов](../../open-school/stream/events.md#student/leftGroup)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Получатели групповых уведомлений потока](../../open-school/stream/listStreamGroupRecipients.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: left, noName, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | да | Название потока |
