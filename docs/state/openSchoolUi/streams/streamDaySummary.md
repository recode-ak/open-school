<!-- dmg-core docs gen — не править -->

# Итог дня потока

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/streamDaySummary`

Вечером ментору по каждому идущему потоку — кто занимался и что сделал; никто — так и сказано.

Код: `platform/ui/src/streams/shared/stream-day-summary.notification.ts`, `frontend/streams/logic/src/shared/stream-day-summary.ncode.ts`, `frontend/streams/chat/src/shared/stream-day-summary.view.ts`

## Получатели

из payload события, поля `mentorId`

## Связи

- → Ведёт на экран: [📋 Сравнение студентов](streamCompare.md)
- → Уведомляется событием: [Пора прислать ментору итог дня потока](../../open-school/stream/events.md#study-day/streamSummaryDue)
- → Читает UC: [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: default, empty, late, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `day` | string | да | День сводки — ГГГГ-ММ-ДД дня школы |
| `total` | integer | да | Студентов учится в потоке |
| `studied` | integer | да | Из них занимались сегодня |
| `today` | object[] (поля — в Def, отпечаток 5448) | да | Кто занимался сегодня: больше шагов — выше |
| `todayRest` | integer | да | Сколько занимавшихся сегодня не поместилось |
| `yesterday` | object[] (поля — в Def, отпечаток 890a) | да | Чьё вчерашнее не вошло в прошлую сводку |
| `yesterdayRest` | integer | да | Сколько строк о вчерашнем не поместилось |
