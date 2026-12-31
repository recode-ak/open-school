<!-- dmg-core docs gen — не править -->

# Прежний текст отзыва

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/readReviewHistory`

Человек читает, что было в отзыве и в своём слове рядом с ним до правки или снятия.

Код: `platform/ui/src/peer-review/read-review-history/read-review-history.story.ts`

## Вход

- Старт: [🕓 Прежний текст](reviewHistory.md)
- Действие [🕓 Прежний текст](scopeReviews.md#history) на экране [💬 Отзывы потока](scopeReviews.md) → [🕓 Прежний текст](reviewHistory.md)
- Действие [🕓 Прежний текст](../profile/profileReviews.md#history) на экране [📥 Отзывы](../profile/profileReviews.md) → [🕓 Прежний текст](reviewHistory.md)
- Действие [🕓 Прежний текст](../school/schoolReviews.md#history) на экране [Отзывы о школе](../school/schoolReviews.md) → [🕓 Прежний текст](reviewHistory.md)

## Переходы

- [🕓 Прежний текст](reviewHistory.md) → [💬 Отзывы потока](scopeReviews.md) (💬 К отзывам)

## Связи

- → Включает: [🕓 Прежний текст](reviewHistory.md)
- → Ведёт в сторис: [Отзывы потока](readScopeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Отзывы потока](readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Знакомство со школой](../school/exploreSchool.md)

## Свойства

- `hint`: Посмотри, что было написано раньше
- `callers`: user
- `goal`: чтобы видеть, что и когда в отзыве изменили
