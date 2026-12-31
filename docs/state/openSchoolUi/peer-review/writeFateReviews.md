<!-- dmg-core docs gen — не править -->

# Отзывы после потока

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeFateReviews`

Учёба студента в потоке кончилась: он и ментор пишут отзывы и нажимают «Готово».

## Вход

- Старт: [Окно отзывов](reviewCampaign.md)
- Уведомление [Остались сутки](reviewLastDay.md), событие [Последний день круга отзывов](../../open-school/peer-review/events.md#round-mark/lastDay) → [Окно отзывов](reviewCampaign.md)
- Действие [Открыть окно](reviewHub.md#open) на экране [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md)
- Вариант [✍️ Написать отзыв](index.md#roundEndedTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)
- Вариант [✍️ Написать отзыв](index.md#roundLeftTask/write) на экране [📋 На мне](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (Написать отзыв)
- [Как писать отзыв](reviewGuide.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [Отзыв](reviewInput.md) → [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Как писать отзыв](reviewGuide.md), [Отзыв](reviewInput.md)
- → Ведёт в сторис: [Отзывы](writeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Напиши отзывы и нажми «Готово», пока окно открыто
- `callers`: user
- `goal`: чтобы ментор, соученики и школа узнали, что было полезно и что мешало

### `outcomes`

```json
[{"name":"written","label":"📝 Отзыв записан","description":"Черновик записан; уйдёт он по «Готово».","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"written"}],"after":"back"}]
```
