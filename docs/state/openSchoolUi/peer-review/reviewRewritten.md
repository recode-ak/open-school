<!-- dmg-core docs gen — не править -->

# Отзыв переписан

Вид: Уведомление (`notification`) · id: `openSchoolUi/peer-review/reviewRewritten`

Адресату сообщают, что автор заменил текст отзыва о нём: автор и его роль; ссылка открывает карточку этого отзыва с новым текстом.

Код: `platform/ui/src/peer-review/read-scope-reviews/review-rewritten.notification.ts`, `frontend/peer-review/logic/src/read-scope-reviews/review-rewritten.ncode.ts`, `frontend/peer-review/chat/src/read-scope-reviews/review-rewritten.view.ts`

## Получатели

из payload события, поля `recipientId`

## Связи

- → Ведёт на экран: [💬 Отзывы потока](scopeReviews.md)
- → Уведомляется событием: [Текст отзыва заменён](../../open-school/peer-review/events.md#review/rewritten)
- → Читает UC: [Пользователи по списку UUID](../../open-school/user/getUsersByIds.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: classmate, mentor, noName

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | нет | Имя автора; нет — профиль не найден |
| `relation` | "classmate" \| "student" \| "mentor" | да | Кем автор приходится адресату: соученик, студент или ментор |
