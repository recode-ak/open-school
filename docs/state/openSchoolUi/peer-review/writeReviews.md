<!-- dmg-core docs gen — не править -->

# Отзывы

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeReviews`

Человек выбирает своё открытое окно, пишет, кому хочет, и нажимает «Готово».

## Вход

- Старт: [💬 Мои отзывы](reviewHub.md)
- Уведомление [Остались сутки](reviewLastDay.md), событие [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay) → [Окно отзывов](reviewCampaign.md)
- Действие [✍️ Написать отзывы](../learning/studyHub.md#writeReviews) на экране [🎓 Моя учёба](../learning/studyHub.md) → [💬 Мои отзывы](reviewHub.md)
- Действие [✍️ Написать отзывы](../mentoring/mentorStreams.md#writeReviews) на экране [📋 Мои потоки](../mentoring/mentorStreams.md) → [💬 Мои отзывы](reviewHub.md)
- Действие [✏️ Исправить или снять](scopeReviews.md#myReview) на экране [💬 Отзывы потока](scopeReviews.md) → [Окно отзывов](reviewCampaign.md)
- Действие [✏️ Исправить или снять](../profile/profileReviews.md#myReview) на экране [📥 Отзывы](../profile/profileReviews.md) → [Окно отзывов](reviewCampaign.md)
- Действие [✏️ Исправить или снять](../school/schoolReviews.md#myReview) на экране [Отзывы о школе](../school/schoolReviews.md) → [Окно отзывов](reviewCampaign.md)
- Вариант [✍️ Написать отзыв](index.md#roundEndedTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)
- Вариант [✍️ Написать отзыв](index.md#roundLeftTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (Написать отзыв), [Исправить отзыв](reviewRevision.md) (✏️ Исправить, ✍️ Написать), [Снять отзыв](reviewTakeBack.md) (🚫 Снять)
- [Как писать отзыв](reviewGuide.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md) (Открыть окно)
- [Отзыв](reviewInput.md) → [Окно отзывов](reviewCampaign.md) (↩️ К окну отзывов), [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [Исправить отзыв](reviewRevision.md) → [Окно отзывов](reviewCampaign.md) (↩️ К окну отзывов, ✍️ Отправить), [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв)
- [Снять отзыв](reviewTakeBack.md) → [Окно отзывов](reviewCampaign.md) (🚫 Снять, ↩️ К окну отзывов)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Как писать отзыв](reviewGuide.md), [💬 Мои отзывы](reviewHub.md), [Отзыв](reviewInput.md), [Исправить отзыв](reviewRevision.md), [Снять отзыв](reviewTakeBack.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](../learning/myStudy.md), [Мои потоки](../mentoring/myStreams.md), [Отзывы после потока](writeFateReviews.md)

## Свойства

- `hint`: Расскажи о менторе и соучениках, пока открыто окно отзывов
- `callers`: user
- `goal`: чтобы поделиться отзывом и помочь школе стать лучше

### `outcomes`

```json
[{"name":"written","label":"📝 Отзыв записан","description":"Черновик записан; уйдёт он по «Готово».","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"written"}],"after":"back"},{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/peer-review/reviewHub","exit":"mainMenu"}],"after":"home"}]
```
