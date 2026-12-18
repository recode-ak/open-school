<!-- dmg-core docs gen — не править -->

# Отзыв о подопечном

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeMenteeReview`

Ментор пишет отзыв о подопечном, чья учёба в потоке закончилась: сразу ввод отзыва, пока окно отзывов открыто; текст можно переписать.

Код: `platform/ui/src/peer-review/write-mentee-review/write-mentee-review.story.ts`

## Вход

- Старт: [Отзыв](reviewInput.md)
- Действие [Написать отзыв](reviewCampaign.md#open) на экране [Окно отзывов](reviewCampaign.md) → [Отзыв](reviewInput.md)
- Действие [Открыть окно](reviewHub.md#open) на экране [💬 Мои отзывы](reviewHub.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#mentorReviewTask/write) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Отзыв](reviewInput.md)

## Переходы

- [Отзыв](reviewInput.md) → [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)

## Связи

- → Включает: [Отзыв](reviewInput.md)
- → Ведёт в сторис: [Отзывы](writeReviews.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `hint`: Напиши отзыв о подопечном, пока окно открыто
- `callers`: user
- `goal`: чтобы подопечный и все в школе знали, что у него получалось и над чем стоит поработать

### `outcomes`

```json
[{"name":"sent","label":"✅ Отзыв отправлен","description":"Адресату пришло уведомление.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"sent"}],"after":"back"},{"name":"updated","label":"✏️ Отзыв обновлён","description":"Новый текст заменил прежний — адресату пришло уведомление.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"updated"}],"after":"back"},{"name":"unchanged","label":"✏️ Отзыв не изменился","description":"Текст тот же — адресату ничего не пришло.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"unchanged"}],"after":"back"}]
```
