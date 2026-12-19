<!-- dmg-core docs gen — не править -->

# Ментору напомнили о твоём деле

Вид: Уведомление (`notification`) · id: `openSchoolUi/learning/waitNoticed`

Человеку, который ждёт решения ментора — по заявке в поток, просьбе вернуться или итогу за пройденную программу, — сообщают, что дело не забыто: бот напомнил ментору, и сколько дней оно ждёт, если напоминание не первое. Ответ придёт сюда же; кнопок нет.

Код: `platform/ui/src/learning/my-study/wait-noticed.notification.ts`, `frontend/learning/logic/src/my-study/wait-noticed.ncode.ts`, `frontend/learning/chat/src/my-study/wait-noticed.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Уведомляется событием: [Ждущему: ментору напомнили о его деле](../../open-school/stream/events.md#student/waitNoticed)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: enrollmentFirst, returnFirst, outcomeFirst, enrollmentAgain, returnAgain, outcomeAgain, long, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `what` | "enrollment" \| "return" \| "outcome" | да | чего ждёт запись: заявка в поток, просьба вернуться или итог |
| `first` | boolean | да | первое напоминание ментору по этому делу |
| `days` | integer | да | полных суток от «ждёт с» |
| `streamTitle` | string | нет | Название потока |
