<!-- dmg-core docs gen — не править -->

# Запись на поток

Вид: Сторис (`story`) · id: `openSchoolUi/streams/enrollInStream`

Человек записывается на поток: вводит кодовое слово, если оно задано, и получает подтверждение записи с датой начала и группой студентов.

Код: `platform/ui/src/streams/enroll-in-stream/enroll-in-stream.story.ts`

## Вход

- Старт: [📝 Запись на поток](streamEnroll.md)
- Уведомление [Заявка отклонена](enrollmentDeclined.md), событие [Заявка в идущий поток отклонена](../../open-school/stream/events.md#student/requestDeclined) → [📝 Запись на поток](streamEnroll.md)
- Действие [📝 Записаться](../courses/streamInvite.md#enroll) на экране [Приглашение на поток](../courses/streamInvite.md) → [📝 Запись на поток](streamEnroll.md)
- Действие [📝 Записаться](streamCard.md#enroll) на экране [Карточка потока](streamCard.md) → [📝 Запись на поток](streamEnroll.md)

## Переходы

- [📝 Запись на поток](streamEnroll.md) → [Карточка потока](streamCard.md) (📋 К потоку), [✅ Запись прошла](streamEnrolled.md) (🔑 Ввести слово, 📝 Записаться)
- [✅ Запись прошла](streamEnrolled.md) → [Карточка потока](streamCard.md) (К потоку)

## Связи

- → Включает: [📝 Запись на поток](streamEnroll.md), [✅ Запись прошла](streamEnrolled.md)
- → Ведёт в сторис: [Поток](viewStream.md)
- → Направляет исход: [🎓 Моя учёба](../learning/studyHub.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Приглашение на поток](../courses/answerInvite.md), [Поток](viewStream.md)

## Свойства

- `hint`: Запишись на поток, пока идёт набор
- `callers`: user
- `goal`: чтобы попасть на поток и начать учиться

### `outcomes`

```json
[{"name":"study","label":"В мою учёбу","description":"Человек переходит с экрана «✅ Запись прошла» в свою учёбу.","exits":[{"screen":"openSchoolUi/streams/streamEnrolled","exit":"study"}],"after":{"screen":"openSchoolUi/learning/studyHub","params":{}}},{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню с экрана «✅ Запись прошла».","exits":[{"screen":"openSchoolUi/streams/streamEnrolled","exit":"mainMenu"}],"after":"home"}]
```
