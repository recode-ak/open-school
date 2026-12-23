<!-- dmg-core docs gen — не править -->

# Студент не занимается — скоро запись

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/lapseReported`

Ментору потока сообщают, что студент не занимается столько-то дней (без дней паузы; была пауза в простое — «не считая паузы по …») и ему было предупреждение; через 2 дня запишем «перестал учиться». Совет — связаться; ссылка «👤 Профиль» студента.

Код: `platform/ui/src/streams/manage-stream/lapse-reported.notification.ts`, `frontend/streams/logic/src/manage-stream/lapse-reported.ncode.ts`, `frontend/streams/chat/src/manage-stream/lapse-reported.view.ts`

## Получатели

выход UC [Ментор потока](../../open-school/stream/listStreamMentors.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `mentorId`

## Связи

- → Ведёт на экран: [👤 Профиль](../profile/profile.md)
- → Уведомляется событием: [Ментору: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseReported)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Ментор потока](../../open-school/stream/listStreamMentors.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: named, afterPause, noName, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | нет | Название потока |
| `days` | integer | да | Полных дней без занятий |
| `pauseLastDay` | string | нет | Последний день паузы, кончившейся сроком в этом простое — ГГГГ-ММ-ДД дня школы; не было — нет: «не считая паузы по …» |

### `linkLabels`

```json
{"openSchoolUi/profile/profile":"👤 Профиль"}
```
