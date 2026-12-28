<!-- dmg-core docs gen — не править -->

# Окно отзывов закрылось

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewWindowClosed`

Ментору или студенту, который не написал все свои отзывы, сообщают, что окно отзывов по потоку закрылось и в какой день: ментору — что отзыв о подопечном не написан, студенту — что отзыв ментору не написан или сколько написано из скольких. Написавшему всё сообщения нет; кнопок нет.

Код: `platform/ui/src/peer-review/shared/review-window-closed.notification.ts`, `frontend/peer-review/logic/src/shared/review-window-closed.ncode.ts`, `frontend/peer-review/chat/src/shared/review-window-closed.view.ts`

## Получатели

выход UC [Кому сказать о закрытом окне](../../open-school/peer-review/listWindowMissers.md) (ребро `recipients`), вход: `executorId` ← payload `executorId`, `kind` ← payload `kind`, `refs` ← payload `refs`; поля выхода `userId`

## Связи

- → Уведомляется событием: [Срок задачи вышел](../../open-school/task/events.md#task-mark/expired)
- → Читает UC: [Мои отзывы в окне к закрытию](../../open-school/peer-review/getWindowMiss.md), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- → Получатели из UC: [Кому сказать о закрытом окне](../../open-school/peer-review/listWindowMissers.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: subjectMentor, subjectSome, mentor, long, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `closedOn` | string | да | День закрытия окна для людей — «21 дек.», в зоне человека |
| `streamTitle` | string | нет | Название потока |
| `missing` | object \| object (поля — в Def, отпечаток af24) | да |  |
