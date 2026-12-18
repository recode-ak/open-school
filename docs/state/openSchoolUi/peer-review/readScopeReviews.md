<!-- dmg-core docs gen — не править -->

# Отзывы потока

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/readScopeReviews`

Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку.

Код: `platform/ui/src/peer-review/read-scope-reviews/read-scope-reviews.story.ts`

## Вход

- Старт: [💬 Отзывы потока](scopeReviews.md)
- Уведомление [Новый отзыв](reviewReceived.md), событие [Отзыв записан впервые](../../open-school/peer-review/events.md#review/created) → [💬 Отзывы потока](scopeReviews.md)
- Уведомление [Отзыв переписан](reviewRewritten.md), событие [Текст отзыва заменён](../../open-school/peer-review/events.md#review/rewritten) → [💬 Отзывы потока](scopeReviews.md)
- Действие [💬 Отзывы](../streams/streamCard.md#reviews) на экране [Карточка потока](../streams/streamCard.md) → [💬 Отзывы потока](scopeReviews.md)

## Переходы

- [💬 Отзывы потока](scopeReviews.md) → [Карточка потока](../streams/streamCard.md) (⬅️ К потоку)

## Связи

- → Включает: [💬 Отзывы потока](scopeReviews.md)
- → Ведёт в сторис: [Поток](../streams/viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Поток](../streams/viewStream.md)

## Свойства

- `hint`: Узнай, что участники потока пишут друг о друге
- `callers`: user
- `goal`: чтобы увидеть, как участники потока оценивают учёбу и друг друга
