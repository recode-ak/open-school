<!-- dmg-core docs gen — не править -->

# Студент не занимается — скоро запись

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/lapseReported`

Ментору потока сообщают, что студент не занимается столько-то дней и ему было предупреждение; через 2 дня запишем «перестал учиться». Совет — связаться; ссылка «👤 Профиль» студента.

Код: `platform/ui/src/streams/manage-stream/lapse-reported.notification.ts`, `frontend/streams/logic/src/manage-stream/lapse-reported.ncode.ts`, `frontend/streams/chat/src/manage-stream/lapse-reported.view.ts`

## Получатели

выход UC [Ментор потока](../../open-school/stream/listStreamMentors.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `mentorId`

## Связи

- → Ведёт на экран: [👤 Профиль](../profile/profile.md)
- → Уведомляется событием: [Ментору: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseReported)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- → Получатели из UC: [Ментор потока](../../open-school/stream/listStreamMentors.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: named, noName, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | нет | Название потока |
| `days` | integer | да | Полных дней без занятий |

### `linkLabels`

```json
{"openSchoolUi/profile/profile":"👤 Профиль"}
```
