<!-- dmg-core docs gen — не править -->

# Отзывы о человеке

Вид: Сторис (`story`) · id: `openSchoolUi/profile/viewReviews`

Человек читает отзывы о другом человеке за поток в роли студента или ментора, по одному.

Код: `platform/ui/src/profile/view-reviews/view-reviews.story.ts`

## Вход

- Старт: [📥 Отзывы](profileReviews.md)
- Действие [📥 Отзывы](profileMentoring.md#reviews) на экране [🧭 Менторство](profileMentoring.md) → [📥 Отзывы](profileReviews.md)
- Действие [📥 Отзывы](../streams/studentCard.md#reviews) на экране [🎓 Карточка студента](../streams/studentCard.md) → [📥 Отзывы](profileReviews.md)

## Переходы

- [📥 Отзывы](profileReviews.md) → [Отзыв](../peer-review/reviewInput.md) (✏️ Редактировать), [💬 Ответить](../peer-review/reviewOwnWord.md) (💬 Ответить), [🕓 Целиком](../peer-review/wholeReview.md) (🕓 Целиком), [📥 Отзывы](profileReviews.md) (След. ▶️, ◀️ Пред.)

## Связи

- → Включает: [📥 Отзывы](profileReviews.md)
- → Ведёт в сторис: [Отзыв целиком](../peer-review/readWholeReview.md), [Ответ на отзывы](../peer-review/sayOwnReviewWord.md), [Отзывы после потока](../peer-review/writeFateReviews.md)
- ← Ведёт в сторис: [Студенты потока](../streams/viewStreamStudents.md)
- ← Не включает сторис: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Что пишут о человеке в потоке
- `callers`: user
- `goal`: чтобы прочитать отзывы о человеке за поток
