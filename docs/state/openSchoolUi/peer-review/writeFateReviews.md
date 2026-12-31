<!-- dmg-core docs gen — не править -->

# Отзывы после потока

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeFateReviews`

Учёба студента в потоке кончилась: он пишет о менторе, ментор — о нём, затем студент — о соучениках, по одному. Написанное редактируют в любой день.

## Вход

- Старт: [Отзыв](reviewInput.md)
- Уведомление [Остался один день](reviewLastDay.md), событие [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay) → [Окно отзывов](reviewCampaign.md)
- Действие [Открыть окно](reviewHub.md#open) на экране [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md)
- Действие [✏️ Редактировать](scopeReviews.md#myReview) на экране [💬 Отзывы потока](scopeReviews.md) → [Отзыв](reviewInput.md)
- Действие [✏️ Редактировать](../profile/profileReviews.md#myReview) на экране [📥 Отзывы](../profile/profileReviews.md) → [Отзыв](reviewInput.md)
- Действие [✏️ Редактировать](../school/schoolReviews.md#myReview) на экране [Отзывы о школе](../school/schoolReviews.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#roundEndedTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#roundLeftTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Отзыв](reviewInput.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (✍️ Написать, ✏️ Редактировать)
- [Как писать отзыв](reviewGuide.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [Отзыв](reviewInput.md) → [Окно отзывов](reviewCampaign.md) (⏭ Пропустить, ✅ Отправить, ↩️ К окну отзывов, ✍️ Написать), [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (⏭ Пропустить, ✅ Отправить, ✍️ Написать)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Как писать отзыв](reviewGuide.md), [Отзыв](reviewInput.md)
- → Ведёт в сторис: [Отзывы](writeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Отзывы потока](readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Знакомство со школой](../school/exploreSchool.md)

## Свойства

- `hint`: Напиши отзыв, пока окно открыто
- `callers`: user
- `goal`: чтобы ментор, соученики и школа узнали, что было полезно и что мешало
