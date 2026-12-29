<!-- dmg-core docs gen — не править -->

# Итог недели

Вид: Уведомление (`notification`) · id: `openSchoolUi/learning/weekSummary`

В понедельник утром студенту, который на прошедшей неделе учился, — что он закончил, сколько шагов, учебных дней и времени и где он теперь; потоков два — сообщения два.

Код: `platform/ui/src/learning/my-study/week-summary.notification.ts`, `frontend/learning/logic/src/my-study/week-summary.ncode.ts`, `frontend/learning/chat/src/my-study/week-summary.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](studyHub.md)
- → Уведомляется событием: [Пора прислать студенту итог недели](../../open-school/stream/events.md#study-day/studentWeekSummaryDue)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: default, programDone

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `firstDay` | string | да | Понедельник недели — ГГГГ-ММ-ДД дня школы |
| `lastDay` | string | да | Воскресенье недели — ГГГГ-ММ-ДД дня школы |
| `projects` | integer | да | Учебных проектов в программе потока |
| `steps` | integer | да | Своих шагов за неделю |
| `minutes` | integer | да | Полных минут в занятиях за неделю |
| `days` | integer | да | Учебных дней за неделю |
| `stepsBefore` | integer | нет | Своих шагов неделей раньше; полных дней для учёбы тогда меньше двух — нет поля |
| `place` | object \| object (поля — в Def, отпечаток c2e1) | нет | Где студент в программе потока |
| `finishedLessons` | integer | да | Уроков закончено за неделю |
| `finishedProjects` | object[] (поля — в Def, отпечаток c443) | да | Проекты, законченные за неделю, в порядке программы |
