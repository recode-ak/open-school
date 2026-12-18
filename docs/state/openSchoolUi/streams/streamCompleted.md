<!-- dmg-core docs gen — не править -->

# 🎓 Поток завершён

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/streamCompleted`

Выпускнику, у которого после удаления темы не останется основания остаться в группе студентов, сообщают о завершении потока с благодарностью; если у потока есть тема — до какого дня она останется и кто после неё останется в группе.

Код: `platform/ui/src/streams/manage-stream/stream-completed.notification.ts`, `frontend/streams/logic/src/manage-stream/stream-completed.ncode.ts`, `frontend/streams/chat/src/manage-stream/stream-completed.view.ts`

## Получатели

выход UC [Кому предупреждение о завершении потока](../../open-school/stream/listTopicWarningRecipients.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `userId`

## Связи

- → Уведомляется событием: [Поток завершён](../../open-school/stream/events.md#stream/completed)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- → Получатели из UC: [Кому предупреждение о завершении потока](../../open-school/stream/listTopicWarningRecipients.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: withTopic, noTopic, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `topicRemovalDay` | string | нет | День удаления темы потока, ГГГГ-ММ-ДД, по зоне школы |
