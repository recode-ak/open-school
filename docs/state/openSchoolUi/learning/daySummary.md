<!-- dmg-core docs gen — не править -->

# Итог дня

Вид: Уведомление (`notification`) · id: `openSchoolUi/learning/daySummary`

Вечером студенту, который занимался, — что он сделал за день в потоке, сколько шагов было вчера и сколько обычно; потоков два — сообщения два.

Код: `platform/ui/src/learning/my-study/day-summary.notification.ts`, `frontend/learning/logic/src/my-study/day-summary.ncode.ts`, `frontend/learning/chat/src/my-study/day-summary.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](studyHub.md)
- → Уведомляется событием: [Пора прислать студенту итог дня](../../open-school/stream/events.md#study-day/studentSummaryDue)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: default, noSteps, project

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `day` | string | да | День сводки — ГГГГ-ММ-ДД дня школы |
| `work` | object (поля — в Def, отпечаток 57c8) | да | Что студент сделал за отрезок дня |
| `yesterday` | integer | нет | Своих шагов за весь вчерашний день |
| `average` | integer | нет | Своих шагов в среднем за учебный день |
