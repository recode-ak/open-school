<!-- dmg-core docs gen — не править -->

# Своё слово рядом с отзывами

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/sayOwnReviewWord`

Тот, о ком написали отзывы, дописывает своё, исправляет или снимает его.

Код: `platform/ui/src/peer-review/say-own-review-word/say-own-review-word.story.ts`

## Вход

- Старт: [✍️ Дописать своё](reviewOwnWord.md)
- Действие [✍️ Дописать своё](scopeReviews.md#ownWord) на экране [💬 Отзывы потока](scopeReviews.md) → [✍️ Дописать своё](reviewOwnWord.md)
- Действие [✍️ Дописать своё](../profile/profileReviews.md#ownWord) на экране [📥 Отзывы](../profile/profileReviews.md) → [✍️ Дописать своё](reviewOwnWord.md)
- Действие [✍️ Дописать своё](../school/schoolReviews.md#ownWord) на экране [Отзывы о школе](../school/schoolReviews.md) → [✍️ Дописать своё](reviewOwnWord.md)

## Переходы

- [✍️ Дописать своё](reviewOwnWord.md) → [💬 Отзывы потока](scopeReviews.md) (💬 К отзывам)

## Связи

- → Включает: [✍️ Дописать своё](reviewOwnWord.md)
- → Ведёт в сторис: [Отзывы потока](readScopeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Отзывы потока](readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Знакомство со школой](../school/exploreSchool.md)

## Свойства

- `hint`: Добавь своё рядом с отзывами о тебе
- `callers`: user
- `goal`: чтобы рядом с отзывами было видно и моё слово
