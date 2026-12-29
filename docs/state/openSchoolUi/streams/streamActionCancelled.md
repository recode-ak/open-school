<!-- dmg-core docs gen — не править -->

# Действие с потоком не состоялось

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/streamActionCancelled`

Нажавшему сообщают, что создание, запуск или завершение потока не состоялись: polis сначала не ответил, а потом отказал. Что нажал, какой поток и почему нет; всё осталось как было.

Код: `platform/ui/src/streams/shared/stream-action-cancelled.notification.ts`, `frontend/streams/logic/src/shared/stream-action-cancelled.ncode.ts`, `frontend/streams/chat/src/shared/stream-action-cancelled.view.ts`

## Получатели

из payload события, поля `by`

## Связи

- → Уведомляется событием: [Действие с потоком не состоялось](../../open-school/stream/events.md#stream/actionCancelled)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: create, activate, complete

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `action` | "create" \| "activate" \| "complete" \| "enroll" \| "approve" \| "reinstate" \| "reenroll" \| "drop" \| "abandon" \| "advance" \| "notAdvance" \| "markUnfinished" \| "completeStep" | да | Что нажал получатель |
| `streamTitle` | string | да | Название потока |
| `reason` | string | да | Почему не получилось — словами для человека |
