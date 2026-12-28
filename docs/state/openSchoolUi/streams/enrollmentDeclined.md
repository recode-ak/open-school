<!-- dmg-core docs gen — не править -->

# Заявка отклонена

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/enrollmentDeclined`

Студенту сообщают, что ментор отклонил его заявку в идущий поток: название потока и причина; ссылка на экран записи, где можно подать заявку снова.

Код: `platform/ui/src/streams/decide-enrollment-request/enrollment-declined.notification.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-declined.ncode.ts`, `frontend/streams/chat/src/decide-enrollment-request/enrollment-declined.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [📝 Запись на поток](streamEnroll.md)
- → Уведомляется событием: [Заявка в идущий поток отклонена](../../open-school/stream/events.md#student/requestDeclined)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: declined, long, markdown, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `reason` | string | да | Причина отказа, как её ввёл ментор |
