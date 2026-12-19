<!-- dmg-core docs gen — не править -->

# Окно отзывов закрылось

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewWindowClosed`

Ментору или студенту, который не написал все свои отзывы, сообщают, что окно отзывов по потоку закрылось и в какой день: ментору — что отзыв о подопечном не написан, студенту — что отзыв ментору не написан или сколько написано из скольких. Написавшему всё сообщения нет; кнопок нет.

Код: `platform/ui/src/peer-review/shared/review-window-closed.notification.ts`, `frontend/peer-review/logic/src/shared/review-window-closed.ncode.ts`, `frontend/peer-review/chat/src/shared/review-window-closed.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Уведомляется событием: [Окно отзывов закрылось, отзыв не написан](../../open-school/peer-review/events.md#review-campaign/windowMissed)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: subjectMentor, subjectSome, mentor, long, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `closedOn` | string | да | День закрытия окна для людей — «21 дек.», в зоне человека |
| `streamTitle` | string | нет | Название потока |
| `missing` | object \| object (поля — в Def) | да |  |
