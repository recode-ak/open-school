<!-- dmg-core docs gen — не править -->

# Ответ на отзывы

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/sayOwnReviewWord`

Тот, о ком написали отзывы, отвечает на них или редактирует ответ.

Код: `platform/ui/src/peer-review/say-own-review-word/say-own-review-word.story.ts`

## Вход

- Старт: [💬 Ответить](reviewOwnWord.md)
- Действие [💬 Ответить](scopeReviews.md#ownWord) на экране [💬 Отзывы потока](scopeReviews.md) → [💬 Ответить](reviewOwnWord.md)
- Действие [💬 Ответить](../profile/profileReviews.md#ownWord) на экране [📥 Отзывы](../profile/profileReviews.md) → [💬 Ответить](reviewOwnWord.md)
- Действие [💬 Ответить](../school/schoolReviews.md#ownWord) на экране [Отзывы о школе](../school/schoolReviews.md) → [💬 Ответить](reviewOwnWord.md)

## Переходы

- [💬 Ответить](reviewOwnWord.md) → [💬 Отзывы потока](scopeReviews.md) (💬 К отзывам)

## Связи

- → Включает: [💬 Ответить](reviewOwnWord.md)
- → Ведёт в сторис: [Отзывы потока](readScopeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Отзывы потока](readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Знакомство со школой](../school/exploreSchool.md)

## Свойства

- `hint`: Ответь на отзывы о тебе
- `callers`: user
- `goal`: чтобы рядом с отзывами был виден и мой ответ
