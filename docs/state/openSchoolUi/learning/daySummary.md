<!-- dmg-core docs gen — не править -->

# Итог дня

Вид: Уведомление (`notification`) · id: `openSchoolUi/learning/daySummary`

Вечером студенту, который занимался, — что он сделал за день в потоке и сколько шагов у него обычно; потоков два — сообщения два.

Код: `platform/ui/src/learning/my-study/day-summary.notification.ts`, `frontend/learning/logic/src/my-study/day-summary.ncode.ts`, `frontend/learning/chat/src/my-study/day-summary.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](studyHub.md)
- → Уведомляется событием: [Пора прислать студенту итог дня](../../open-school/stream/events.md#study-day/studentSummaryDue)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: default, noSteps, project, onlyYesterday

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `day` | string | да | День сводки — ГГГГ-ММ-ДД дня школы |
| `work` | object (поля — в Def, отпечаток 7967) | нет |  |
| `average` | integer | нет | Своих шагов в среднем за день занятий |
| `yesterday` | object (поля — в Def, отпечаток 0693) | нет |  |
