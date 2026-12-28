<!-- dmg-core docs gen — не править -->

# Ментору напомнили о твоей задаче

Вид: Уведомление (`notification`) · id: `openSchoolUi/learning/waitNoticed`

Человеку, который ждёт решения ментора — по заявке в поток, просьбе вернуться или итогу за пройденную программу, — сообщают, что задача не забыта: бот напомнил ментору, и сколько дней она ждёт, если напоминание не первое. Ответ придёт сюда же; кнопок нет.

Код: `platform/ui/src/learning/my-study/wait-noticed.notification.ts`, `frontend/learning/logic/src/my-study/wait-noticed.ncode.ts`, `frontend/learning/chat/src/my-study/wait-noticed.view.ts`

## Получатели

выход UC [Кто ждёт по задаче](../../open-school/stream/listCaseWaiters.md) (ребро `recipients`), вход: `kind` ← payload `kind`, `refs` ← payload `refs`; поля выхода `userId`

## Связи

- → Уведомляется событием: [Человеку напомнили о задаче](../../open-school/task/events.md#task-mark/reminded)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Сколько ждёт запись](../../open-school/stream/getStudentWait.md)
- → Получатели из UC: [Кто ждёт по задаче](../../open-school/stream/listCaseWaiters.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: enrollmentFirst, returnFirst, outcomeFirst, enrollmentAgain, returnAgain, outcomeAgain, long, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `what` | "enrollment" \| "return" \| "outcome" | да | чего ждёт запись: заявка в поток, просьба вернуться или итог |
| `first` | boolean | да | первое напоминание ментору по этой задаче |
| `days` | integer | да | полных суток от «ждёт с» |
| `streamTitle` | string | нет | Название потока |
