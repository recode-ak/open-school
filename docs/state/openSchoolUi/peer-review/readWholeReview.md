<!-- dmg-core docs gen — не править -->

# Отзыв целиком

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/readWholeReview`

Человек дочитывает отзыв или ответ на него, который не поместился на карточке.

Код: `platform/ui/src/peer-review/read-whole-review/read-whole-review.story.ts`

## Вход

- Старт: [🕓 Целиком](wholeReview.md)
- Действие [🕓 Целиком](scopeReviews.md#whole) на экране [💬 Отзывы потока](scopeReviews.md) → [🕓 Целиком](wholeReview.md)
- Действие [🕓 Целиком](../profile/profileReviews.md#whole) на экране [📥 Отзывы](../profile/profileReviews.md) → [🕓 Целиком](wholeReview.md)
- Действие [🕓 Целиком](../school/schoolReviews.md#whole) на экране [Отзывы о школе](../school/schoolReviews.md) → [🕓 Целиком](wholeReview.md)

## Переходы

- [🕓 Целиком](wholeReview.md) → [💬 Отзывы потока](scopeReviews.md) (💬 К отзывам)

## Связи

- → Включает: [🕓 Целиком](wholeReview.md)
- → Ведёт в сторис: [Отзывы потока](readScopeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Отзывы потока](readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Знакомство со школой](../school/exploreSchool.md)

## Свойства

- `hint`: Дочитай то, что не поместилось
- `callers`: user
- `goal`: чтобы прочесть отзыв до конца
