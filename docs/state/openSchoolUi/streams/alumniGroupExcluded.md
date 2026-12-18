<!-- dmg-core docs gen — не править -->

# Ты больше не в группе студентов

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/alumniGroupExcluded`

Выпускнику, которого организатор убрал при пересмотре и у которого не осталось оснований, сообщают о выводе из группы студентов: группа — для тех, кто учится или собирается учиться дальше; спасибо за окончённый поток; как вернуться — записаться на поток или попроситься обратно кнопкой со ссылкой; кнопка на раздел «Школа».

Код: `platform/ui/src/streams/review-alumni/alumni-group-excluded.notification.ts`, `frontend/streams/logic/src/review-alumni/alumni-group-excluded.ncode.ts`, `frontend/streams/chat/src/review-alumni/alumni-group-excluded.view.ts`

## Получатели

выход UC [Кого исключить из группы студентов](../../open-school/stream/listGroupExclusions.md) (ребро `recipients`), вход: `studentId` ← payload `studentId`; поля выхода `person`

## Связи

- → Ведёт на экран: [Школа](../school/schoolHub.md)
- → Уведомляется событием: [Выпускника убрали из группы студентов](../../open-school/stream/events.md#student/alumniRemoved)
- → Читает UC: [Ссылка в группу с заявкой](../../open-school/stream/getGroupRequestLink.md), [Поток](../../open-school/stream/getStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- → Получатели из UC: [Кого исключить из группы студентов](../../open-school/stream/listGroupExclusions.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Состав

| Вид | Узлов |
|---|---|
| Действие уведомления | 1 |

## Действие уведомления

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="askBack"></a>🙋 Попроситься обратно `openSchoolUi/streams/alumniGroupExcluded/askBack` | Ссылка школы на группу с заявкой — выведенный просится обратно, организаторы увидят просьбу; адреса нет — кнопки нет. | link: requestUrl |  |

## Свойства

- `examples`: withLink, noDate, noLink, long, markdown

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `graduatedDay` | string | нет | День выпуска (момент завершения записи) по зоне получателя, ГГГГ-ММ-ДД; у записи его нет или не прочитан — поля нет |
| `requestUrl` | string | нет | Ссылка школы в группу студентов с заявкой; домен её не отдал — поля нет |
