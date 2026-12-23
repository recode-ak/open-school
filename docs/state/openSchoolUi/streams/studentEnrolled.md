<!-- dmg-core docs gen — не править -->

# Новый студент

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentEnrolled`

Ментору потока сообщают, что в его поток записался новый студент: имя и название потока; ссылка на «Студенты потока».

Код: `platform/ui/src/streams/decide-enrollment-request/student-enrolled.notification.ts`, `frontend/streams/logic/src/decide-enrollment-request/student-enrolled.ncode.ts`, `frontend/streams/chat/src/decide-enrollment-request/student-enrolled.view.ts`

## Получатели

выход UC [Ментор потока](../../open-school/stream/listStreamMentors.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `mentorId`

## Связи

- → Ведёт на экран: [🎓 Карточка студента](studentCard.md)
- → Уведомляется событием: [Студент зачислен](../../open-school/stream/events.md#student/enrolled)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Ментор потока](../../open-school/stream/listStreamMentors.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: enrolled, noName, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | да | Название потока |
