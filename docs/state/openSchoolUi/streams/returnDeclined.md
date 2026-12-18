<!-- dmg-core docs gen — не править -->

# Просьба вернуться не принята

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/returnDeclined`

Человеку сообщают, что ментор не принял его просьбу вернуться в поток: причина ментора и пути — попроситься снова на карточке потока или открыть курс и выбрать другой поток. Ссылка — карточка потока.

Код: `platform/ui/src/streams/decide-return-request/return-declined.notification.ts`, `frontend/streams/logic/src/decide-return-request/return-declined.ncode.ts`, `frontend/streams/chat/src/decide-return-request/return-declined.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [Карточка потока](streamCard.md)
- → Уведомляется событием: [Просьба вернуться в поток отклонена](../../open-school/stream/events.md#student/returnDeclined)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: declined, long, markdown, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `reason` | string | да | Причина отказа, как её ввёл ментор |

### `linkLabels`

```json
{"openSchoolUi/streams/streamCard":"📋 К потоку"}
```
