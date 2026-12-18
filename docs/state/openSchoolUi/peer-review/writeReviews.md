<!-- dmg-core docs gen — не править -->

# Отзывы

Вид: Сторис (`story`) · id: `openSchoolUi/peer-review/writeReviews`

Автор окна судьбы студента пишет отзывы адресатам: хаб кампаний, список адресатов, ввод текста и справка.

Код: `platform/ui/src/peer-review/write-reviews/write-reviews.story.ts`

## Вход

- Старт: [💬 Мои отзывы](reviewHub.md)
- Действие [✍️ Написать отзывы](../learning/studyHub.md#writeReviews) на экране [🎓 Моя учёба](../learning/studyHub.md) → [💬 Мои отзывы](reviewHub.md)
- Действие [✍️ Написать отзывы](../mentoring/mentorStreams.md#writeReviews) на экране [📋 Мои потоки](../mentoring/mentorStreams.md) → [💬 Мои отзывы](reviewHub.md)
- Вариант [✍️ Написать отзыв](index.md#mentorReviewTask/write) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Отзыв](reviewInput.md)
- Вариант [✍️ Написать отзыв](index.md#subjectReviewsTask/write) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Окно отзывов](reviewCampaign.md)

## Переходы

- [Окно отзывов](reviewCampaign.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы), [Отзыв](reviewInput.md) (Написать отзыв)
- [Как писать отзыв](reviewGuide.md) → [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)
- [💬 Мои отзывы](reviewHub.md) → [Окно отзывов](reviewCampaign.md) (Открыть окно), [Отзыв](reviewInput.md) (Открыть окно)
- [Отзыв](reviewInput.md) → [Как писать отзыв](reviewGuide.md) (❔ Как писать отзыв), [💬 Мои отзывы](reviewHub.md) (↩️ Мои отзывы)

## Связи

- → Включает: [Окно отзывов](reviewCampaign.md), [Как писать отзыв](reviewGuide.md), [💬 Мои отзывы](reviewHub.md), [Отзыв](reviewInput.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](../learning/myStudy.md), [Мои потоки](../mentoring/myStreams.md), [Отзывы после потока](writeFateReviews.md), [Отзыв о подопечном](writeMenteeReview.md)

## Свойства

- `hint`: Расскажи о менторе и одногруппниках, пока открыто окно отзывов
- `callers`: user
- `goal`: чтобы поделиться отзывом и помочь школе стать лучше

### `outcomes`

```json
[{"name":"sent","label":"✅ Отзыв отправлен","description":"Адресату пришло уведомление.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"sent"}],"after":"back"},{"name":"updated","label":"✏️ Отзыв обновлён","description":"Новый текст заменил прежний — адресату пришло уведомление.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"updated"}],"after":"back"},{"name":"unchanged","label":"✏️ Отзыв не изменился","description":"Текст тот же — адресату ничего не пришло.","exits":[{"screen":"openSchoolUi/peer-review/reviewInput","exit":"unchanged"}],"after":"back"},{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню из хаба отзывов.","exits":[{"screen":"openSchoolUi/peer-review/reviewHub","exit":"mainMenu"}],"after":"home"}]
```
