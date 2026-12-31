<!-- dmg-core docs gen — не править -->

# Отзывы после потока

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeFateReviews`

Учёба студента в потоке кончилась: он и ментор пишут отзывы и нажимают «Готово».

## Вход

- Старт: [Окно отзывов](reviewCampaign.md)
- Уведомление [Остались сутки](reviewLastDay.md), событие [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay) → [Окно отзывов](reviewCampaign.md)
- Действие [Открыть окно](reviewHub.md#open) на экране [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md)
- Действие [✏️ Исправить или снять](scopeReviews.md#myReview) на экране [💬 Отзывы потока](scopeReviews.md) → [Окно отзывов](reviewCampaign.md)
- Действие [✏️ Исправить или снять](../profile/profileReviews.md#myReview) на экране [📥 Отзывы](../profile/profileReviews.md) → [Окно отзывов](reviewCampaign.md)
- Действие [✏️ Исправить или снять](../school/schoolReviews.md#myReview) на экране [Отзывы о школе](../school/schoolReviews.md) → [Окно отзывов](reviewCampaign.md)
- Вариант [✍️ Написать отзыв](index.md#roundEndedTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)
- Вариант [✍️ Написать отзыв](index.md#roundLeftTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (Написать отзыв), [Исправить отзыв](reviewRevision.md) (✏️ Исправить, ✍️ Написать), [Снять отзыв](reviewTakeBack.md) (🚫 Снять)
- [Как писать отзыв](reviewGuide.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [Отзыв](reviewInput.md) → [Окно отзывов](reviewCampaign.md) (↩️ К окну отзывов), [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [Исправить отзыв](reviewRevision.md) → [Окно отзывов](reviewCampaign.md) (↩️ К окну отзывов, ✍️ Отправить), [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв)
- [Снять отзыв](reviewTakeBack.md) → [Окно отзывов](reviewCampaign.md) (🚫 Снять, ↩️ К окну отзывов)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Как писать отзыв](reviewGuide.md), [Отзыв](reviewInput.md), [Исправить отзыв](reviewRevision.md), [Снять отзыв](reviewTakeBack.md)
- → Ведёт в сторис: [Отзывы](writeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Отзывы потока](readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Знакомство со школой](../school/exploreSchool.md)

## Свойства

- `hint`: Напиши отзывы и нажми «Готово», пока окно открыто
- `callers`: user
- `goal`: чтобы ментор, соученики и школа узнали, что было полезно и что мешало

### `outcomes`

```json
[{"name":"written","label":"📝 Отзыв записан","description":"Черновик записан; уйдёт он по «Готово».","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"written"}],"after":"back"}]
```
