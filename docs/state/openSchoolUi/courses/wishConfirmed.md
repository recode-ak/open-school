<!-- dmg-core docs gen — не править -->

# Желание подтверждено

Вид: Уведомление (`notification`) · id: `openSchoolUi/courses/wishConfirmed`

Менторам курса сообщают, что чьё-то желание пройти курс подтверждено анкетой.

Код: `platform/ui/src/courses/shared/wish-confirmed.notification.ts`, `frontend/courses/logic/src/shared/wish-confirmed.ncode.ts`, `frontend/courses/chat/src/shared/wish-confirmed.view.ts`

## Получатели

выход UC [Менторы курса](../../open-school/stream/listCourseMentors.md) (ребро `recipients`), вход: `courseId` ← payload `courseId`, `exceptUserId` ← payload `userId`; поля выхода `mentorId`

## Связи

- → Уведомляется событием: [Желание подтверждено](../../open-school/wish/events.md#wish/confirmed)
- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Менторы курса](../../open-school/stream/listCourseMentors.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: sample, noName

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | нет | Имя автора; нет — профиля нет |
| `course` | string | да | Название курса |
