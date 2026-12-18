<!-- dmg-core docs gen — не править -->

# 🚀 Поток начался

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/streamLaunched`

Студентам, которые учатся в потоке, сообщают о его запуске: название потока, первый шаг уже ждёт; ссылка «🎓 Начать учёбу» на «Моя учёба» с записью этого потока и строка, что за ней.

Код: `platform/ui/src/streams/manage-stream/stream-launched.notification.ts`, `frontend/streams/logic/src/manage-stream/stream-launched.ncode.ts`, `frontend/streams/chat/src/manage-stream/stream-launched.view.ts`

## Получатели

выход UC [Учащиеся потока](../../open-school/stream/listStreamLearners.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md)
- → Уведомляется событием: [Поток запущен](../../open-school/stream/events.md#stream/launched)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- → Получатели из UC: [Учащиеся потока](../../open-school/stream/listStreamLearners.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: launched, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |

### `linkLabels`

```json
{"openSchoolUi/learning/studyHub":"🎓 Начать учёбу"}
```
