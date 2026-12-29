<!-- dmg-core docs gen — не править -->

# Итог дня потока

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/streamDaySummary`

Вечером ментору по каждому идущему потоку — кто занимался, кто нет и где каждый в программе.

Код: `platform/ui/src/streams/shared/stream-day-summary.notification.ts`, `frontend/streams/logic/src/shared/stream-day-summary.ncode.ts`, `frontend/streams/chat/src/shared/stream-day-summary.view.ts`

## Получатели

из payload события, поля `mentorId`

## Связи

- → Ведёт на экран: [📋 Сравнение студентов](streamCompare.md)
- → Уведомляется событием: [Пора прислать ментору итог дня потока](../../open-school/stream/events.md#study-day/streamSummaryDue)
- → Читает UC: [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: default, empty, many, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `day` | string | да | День сводки — ГГГГ-ММ-ДД дня школы |
| `total` | integer | да | Занимавшиеся сегодня и те, от кого занятий ждали: без студентов на паузе и прошедших программу |
| `studiedYesterday` | integer | да | Сколько из тех же студентов (total) занимались вчера |
| `studied` | object[] (поля — в Def, отпечаток 9e59) | да | Кто занимался: больше шагов — выше |
| `absent` | object[] (поля — в Def, отпечаток 76d2) | да | Кто не занимался: последний шаг недавно — выше |
