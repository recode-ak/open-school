<!-- dmg-core docs gen — не править -->

# Ты больше не в группе студентов

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/topicGroupExcludedOnChoice`

Выпускнику, который после удаления темы потока сменил выбор «что дальше» и остался без оснований, сообщают о выводе из группы студентов — тем же текстом, что при удалении темы.

Код: `platform/ui/src/streams/choose-next/topic-group-excluded-on-choice.notification.ts`, `frontend/streams/logic/src/choose-next/topic-group-excluded-on-choice.ncode.ts`, `frontend/streams/chat/src/choose-next/topic-group-excluded-on-choice.view.ts`

## Получатели

выход UC [Кого известить о выводе после смены выбора](../../open-school/stream/listTopicChoiceExclusions.md) (ребро `recipients`), вход: `studentId` ← payload `studentId`; поля выхода `person`

## Связи

- → Ведёт на экран: [Школа](../school/schoolHub.md), [🤔 Что дальше?](streamNext.md)
- → Уведомляется событием: [Студент выбрал, что дальше](../../open-school/stream/events.md#student/nextPreferenceChosen)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- → Получатели из UC: [Кого известить о выводе после смены выбора](../../open-school/stream/listTopicChoiceExclusions.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: removed, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `endedDay` | string | нет | День завершения потока по зоне получателя, ГГГГ-ММ-ДД; не прочитан — поля нет |
