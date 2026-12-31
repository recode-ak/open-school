<!-- dmg-core docs gen — не править -->

# Отзывы потока

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/readScopeReviews`

Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку.

Код: `platform/ui/src/peer-review/read-scope-reviews/read-scope-reviews.story.ts`

## Вход

- Старт: [💬 Отзывы потока](scopeReviews.md)
- Уведомление [К отзыву дописали своё](ownReviewWord.md), событие [Рядом с отзывом дописали своё](../../open-school/peer-review/events.md#round-mark/ownWord) → [💬 Отзывы потока](scopeReviews.md)
- Уведомление [Новый отзыв](reviewReceived.md), событие [О человеке сказали в круге отзывов](../../open-school/peer-review/events.md#round-mark/told) → [💬 Отзывы потока](scopeReviews.md)
- Уведомление [Отзыв изменён](reviewRevised.md), событие [Отзыв изменён](../../open-school/peer-review/events.md#round-mark/revised) → [💬 Отзывы потока](scopeReviews.md)
- Действие [💬 К отзывам](reviewHistory.md#toReviews) на экране [🕓 Прежний текст](reviewHistory.md) → [💬 Отзывы потока](scopeReviews.md)
- Действие [💬 К отзывам](reviewOwnWord.md#toReviews) на экране [✍️ Дописать своё](reviewOwnWord.md) → [💬 Отзывы потока](scopeReviews.md)
- Действие [💬 Отзывы](../streams/streamCard.md#reviews) на экране [Карточка потока](../streams/streamCard.md) → [💬 Отзывы потока](scopeReviews.md)

## Переходы

- [💬 Отзывы потока](scopeReviews.md) → [Окно отзывов](reviewCampaign.md) (✏️ Исправить или снять), [🕓 Прежний текст](reviewHistory.md) (🕓 Прежний текст), [✍️ Дописать своё](reviewOwnWord.md) (✍️ Дописать своё), [Карточка потока](../streams/streamCard.md) (⬅️ К потоку)

## Связи

- → Включает: [💬 Отзывы потока](scopeReviews.md)
- → Ведёт в сторис: [Прежний текст отзыва](readReviewHistory.md), [Своё слово рядом с отзывами](sayOwnReviewWord.md), [Отзывы после потока](writeFateReviews.md), [Поток](../streams/viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Прежний текст отзыва](readReviewHistory.md), [Своё слово рядом с отзывами](sayOwnReviewWord.md), [Поток](../streams/viewStream.md)

## Свойства

- `hint`: Узнай, что участники потока пишут друг о друге
- `callers`: user
- `goal`: чтобы увидеть, как участники потока оценивают учёбу и друг друга
