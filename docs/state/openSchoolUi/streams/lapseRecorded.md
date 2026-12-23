<!-- dmg-core docs gen — не править -->

# Записали «перестал учиться»

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/lapseRecorded`

Ментору потока сообщают, что записано «перестал учиться»: имя студента, поток, сколько дней не было занятий (не прочитано — без числа; была пауза в простое — «не считая паузы по …») и что предупреждения были; вернуть в поток может ментор — ссылка на карточку студента.

Код: `platform/ui/src/streams/manage-stream/lapse-recorded.notification.ts`, `frontend/streams/logic/src/manage-stream/lapse-recorded.ncode.ts`, `frontend/streams/chat/src/manage-stream/lapse-recorded.view.ts`

## Получатели

выход UC [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md) (ребро `recipients`), вход: `cause` ← payload `cause`, `streamId` ← payload `streamId`, `userId` ← payload `userId`, `who` ← payload `who`; поля выхода `lapseMentorId`

## Связи

- → Ведёт на экран: [🎓 Карточка студента](studentCard.md)
- → Уведомляется событием: [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: named, afterPause, noDays, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentName` | string | нет | Имя студента; профиль не найден — поля нет |
| `streamTitle` | string | нет | Название потока |
| `days` | integer | нет | Полных дней без занятий |
| `pauseLastDay` | string | нет | Последний день паузы, кончившейся сроком в этом простое — ГГГГ-ММ-ДД дня школы; не было — нет: «не считая паузы по …» |
