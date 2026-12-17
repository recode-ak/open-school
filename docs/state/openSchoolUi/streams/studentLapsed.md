<!-- dmg-core docs gen — не править -->

# Ты перестал учиться

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentLapsed`

Студенту сообщают, что записано «перестал учиться» в потоке: прогресс сохранён; вернуться в этот поток — написать ментору, в другой — открыть курс и выбрать поток. Ссылка — карточка потока.

Код: `platform/ui/src/streams/manage-stream/student-lapsed.notification.ts`, `frontend/streams/logic/src/manage-stream/student-lapsed.ncode.ts`, `frontend/streams/chat/src/manage-stream/student-lapsed.view.ts`

## Получатели

выход UC [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md) (ребро `recipients`), вход: `cause` ← payload `cause`, `streamId` ← payload `streamId`, `userId` ← payload `userId`, `who` ← payload `who`; поля выхода `userId`

## Связи

- → Ведёт на экран: [Карточка потока](streamCard.md)
- → Уведомляется событием: [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- → Получатели из UC: [Кого известить об уходе студента](../../open-school/stream/listAbandonmentRecipients.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: lapsed, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
