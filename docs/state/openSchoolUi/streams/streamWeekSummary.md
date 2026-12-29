<!-- dmg-core docs gen — не править -->

# Итог недели потока

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/streamWeekSummary`

В понедельник утром ментору по каждому идущему потоку — кто на прошедшей неделе не учился, кто слабо, как остальные и кто на паузе.

Код: `platform/ui/src/streams/shared/stream-week-summary.notification.ts`, `frontend/streams/logic/src/shared/stream-week-summary.ncode.ts`, `frontend/streams/chat/src/shared/stream-week-summary.view.ts`

## Получатели

из payload события, поля `mentorId`

## Связи

- → Ведёт на экран: [📋 Сравнение студентов](streamCompare.md)
- → Уведомляется событием: [Пора прислать ментору итог недели потока](../../open-school/stream/events.md#study-day/streamWeekSummaryDue)
- → Читает UC: [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: default, many, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `firstDay` | string | да | Понедельник недели — ГГГГ-ММ-ДД дня школы |
| `lastDay` | string | да | Воскресенье недели — ГГГГ-ММ-ДД дня школы |
| `total` | integer | да | Учившиеся и те, от кого учёбы ждали: без не учившихся на паузе и прошедших программу |
| `studiedBefore` | integer | нет | Сколько из тех же студентов (total) учились неделей раньше; никого ещё не было — нет поля |
| `absent` | object[] (поля — в Def, отпечаток e8d6) | да | Кто не учился: последний шаг давно — выше |
| `weak` | object[] (поля — в Def, отпечаток 5f19) | да | Кто учился слабо: больше шагов — выше |
| `others` | object[] (поля — в Def, отпечаток 5f19) | да | Остальные учившиеся: больше шагов — выше |
| `paused` | object[] (поля — в Def, отпечаток 2899) | да | Не учившиеся на паузе |
