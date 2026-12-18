<!-- dmg-core docs gen — не править -->

# Отзывы после потока

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeFateReviews`

Студент, чья учёба в потоке закончилась, пишет отзывы ментору и тем, кто учился рядом: окно отзывов, адресат, ввод; текст можно переписать.

Код: `platform/ui/src/peer-review/write-fate-reviews/write-fate-reviews.story.ts`

## Вход

- Старт: [Окно отзывов](reviewCampaign.md)
- Действие [Открыть окно](reviewHub.md#open) на экране [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md)
- Действие [Открыть окно](reviewHub.md#open) на экране [💬 Мои отзывы](reviewHub.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#mentorReviewTask/write) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#subjectReviewsTask/write) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (Написать отзыв)
- [Отзыв](reviewInput.md) → [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Отзыв](reviewInput.md)
- → Ведёт в сторис: [Отзывы](writeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Напиши отзывы, пока окно открыто
- `callers`: user
- `goal`: чтобы ментор, соученики и школа узнали, что было полезно и что мешало

### `outcomes`

```json
[{"name":"sent","label":"✅ Отзыв отправлен","description":"Адресату пришло уведомление.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"sent"}],"after":"back"},{"name":"updated","label":"✏️ Отзыв обновлён","description":"Новый текст заменил прежний — адресату пришло уведомление.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"updated"}],"after":"back"},{"name":"unchanged","label":"✏️ Отзыв не изменился","description":"Текст тот же — адресату ничего не пришло.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"unchanged"}],"after":"back"}]
```
