<!-- dmg-core docs gen — не править -->

# Ты больше не в группе студентов

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/topicGroupExcluded`

Выпускнику без оснований остаться сообщают о выводе из группы студентов после удаления темы потока: поток закончился, кто остаётся в группе, как вернуться — выбрать «Хочу учиться дальше» кнопкой «Что дальше?» или записаться на поток; кнопка на раздел «Школа».

Код: `platform/ui/src/streams/choose-next/topic-group-excluded.notification.ts`, `frontend/streams/logic/src/choose-next/topic-group-excluded.ncode.ts`, `frontend/streams/chat/src/choose-next/topic-group-excluded.view.ts`

## Получатели

выход UC [Кого исключить после удаления темы потока](../../open-school/stream/listStreamGroupExclusions.md) (ребро `recipients`), вход: `streamId` ← payload `streamId`; поля выхода `person`

## Связи

- → Ведёт на экран: [Школа](../school/schoolHub.md), [🤔 Что дальше?](streamNext.md)
- → Уведомляется событием: [Тема потока удалена](../../open-school/stream/events.md#stream/topicRemoved)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- → Получатели из UC: [Кого исключить после удаления темы потока](../../open-school/stream/listStreamGroupExclusions.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: removed, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `endedDay` | string | нет | День завершения потока по зоне получателя, ГГГГ-ММ-ДД; не прочитан — поля нет |
