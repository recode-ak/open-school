<!-- dmg-core docs gen — не править -->

# Действие с записью не состоялось

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentActionCancelled`

Нажавшему сообщают, что запись, выход, приём, возврат или итог не состоялись: polis сначала не ответил, а потом отказал. Что нажал, в каком потоке и почему нет; всё осталось как было.

Код: `platform/ui/src/streams/shared/student-action-cancelled.notification.ts`, `frontend/streams/logic/src/shared/student-action-cancelled.ncode.ts`, `frontend/streams/chat/src/shared/student-action-cancelled.view.ts`

## Получатели

из payload события, поля `by`

## Связи

- → Уведомляется событием: [Действие с записью не состоялось](../../open-school/stream/events.md#student/actionCancelled)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: enroll, approve, reinstate, drop, outcome, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `action` | "create" \| "activate" \| "complete" \| "enroll" \| "approve" \| "reinstate" \| "reenroll" \| "drop" \| "abandon" \| "advance" \| "notAdvance" \| "markUnfinished" \| "completeStep" | да | Что нажал получатель |
| `streamTitle` | string | да | Название потока |
| `reason` | string | да | Почему не получилось — словами для человека |
