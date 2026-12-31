<!-- dmg-core docs gen — не править -->

# Отзывы

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeReviews`

Человек выбирает своё открытое окно и пишет отзывы по одному.

## Вход

- Старт: [💬 Мои отзывы](reviewHub.md)
- Уведомление [Остался один день](reviewLastDay.md), событие [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay) → [Окно отзывов](reviewCampaign.md)
- Действие [✍️ Написать отзывы](../learning/studyHub.md#writeReviews) на экране [🎓 Моя учёба](../learning/studyHub.md) → [💬 Мои отзывы](reviewHub.md)
- Действие [✍️ Написать отзывы](../mentoring/mentorStreams.md#writeReviews) на экране [📋 Мои потоки](../mentoring/mentorStreams.md) → [💬 Мои отзывы](reviewHub.md)
- Действие [✏️ Редактировать](scopeReviews.md#myReview) на экране [💬 Отзывы потока](scopeReviews.md) → [Отзыв](reviewInput.md)
- Действие [✏️ Редактировать](../profile/profileReviews.md#myReview) на экране [📥 Отзывы](../profile/profileReviews.md) → [Отзыв](reviewInput.md)
- Действие [✏️ Редактировать](../school/schoolReviews.md#myReview) на экране [Отзывы о школе](../school/schoolReviews.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#roundEndedTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [💬 Мои отзывы](reviewHub.md)
- Вариант [✍️ Написать отзыв](index.md#roundEndedTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#roundLeftTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [💬 Мои отзывы](reviewHub.md)
- Вариант [✍️ Написать отзыв](index.md#roundLeftTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Отзыв](reviewInput.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (✍️ Написать, ✏️ Редактировать)
- [Как писать отзыв](reviewGuide.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md) (Открыть окно)
- [Отзыв](reviewInput.md) → [Окно отзывов](reviewCampaign.md) (⏭ Пропустить, ✅ Отправить, ↩️ К окну отзывов, ✍️ Написать), [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (⏭ Пропустить, ✅ Отправить, ✍️ Написать)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Как писать отзыв](reviewGuide.md), [💬 Мои отзывы](reviewHub.md), [Отзыв](reviewInput.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](../learning/myStudy.md), [Мои потоки](../mentoring/myStreams.md), [Отзывы после потока](writeFateReviews.md)

## Свойства

- `hint`: Расскажи о менторе и соучениках, пока открыто окно отзывов
- `callers`: user
- `goal`: чтобы поделиться отзывом и помочь школе стать лучше

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/peer-review/reviewHub","exit":"mainMenu"}],"after":"home"}]
```
