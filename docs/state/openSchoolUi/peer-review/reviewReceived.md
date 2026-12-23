<!-- dmg-core docs gen — не править -->

# Новый отзыв

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewReceived`

Адресату сообщают, что о нём написали отзыв: автор и его роль; ссылка открывает карточку этого отзыва.

Код: `platform/ui/src/peer-review/read-scope-reviews/review-received.notification.ts`, `frontend/peer-review/logic/src/read-scope-reviews/review-received.ncode.ts`, `frontend/peer-review/chat/src/read-scope-reviews/review-received.view.ts`

## Получатели

из payload события, поля `recipientId`

## Связи

- → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md)
- → Уведомляется событием: [Отзыв записан впервые](../../open-school/peer-review/events.md#review/created)
- → Читает UC: [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: classmate, student, mentor, noName

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | нет | Имя автора; нет — профиль не найден |
| `relation` | "classmate" \| "student" \| "mentor" | да | Кем автор приходится адресату: соученик, студент или ментор |
