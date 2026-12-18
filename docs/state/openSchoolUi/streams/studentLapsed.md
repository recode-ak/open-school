<!-- dmg-core docs gen — не править -->

# Ты перестал учиться

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentLapsed`

Студенту сообщают, что записано «перестал учиться» в потоке (после паузы в простое — строка «Занятий не было N дн., не считая паузы по …»): прогресс сохранён; вернуться в этот поток — написать ментору, в другой — открыть курс и выбрать поток; строка о просьбе вернуться. Ссылки — подтверждение просьбы и карточка потока.

Код: `platform/ui/src/streams/manage-stream/student-lapsed.notification.ts`, `frontend/streams/logic/src/manage-stream/student-lapsed.ncode.ts`, `frontend/streams/chat/src/manage-stream/student-lapsed.view.ts`

## Получатели

выход UC [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md) (ребро `recipients`), вход: `cause` ← payload `cause`, `streamId` ← payload `streamId`, `userId` ← payload `userId`, `who` ← payload `who`; поля выхода `userId`

## Связи

- → Ведёт на экран: [↩️ Попроситься обратно?](returnRequestConfirm.md), [Карточка потока](streamCard.md)
- → Уведомляется событием: [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md)
- → Получатели из UC: [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: lapsed, afterPause, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `days` | integer | нет | Полных дней без занятий |
| `pauseLastDay` | string | нет | Последний день паузы, кончившейся сроком в этом простое — ГГГГ-ММ-ДД дня школы; не было — нет: «не считая паузы по …» |

### `linkLabels`

```json
{"openSchoolUi/streams/returnRequestConfirm":"↩️ Попроситься обратно"}
```
