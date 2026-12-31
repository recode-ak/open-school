<!-- dmg-core docs gen — не править -->

# Знакомство со школой

Вид: Сторис (`story`) · id: `openSchoolUi/school/exploreSchool`

Человек смотрит визитную карточку школы, её контакты и отзывы о менторах.

Код: `platform/ui/src/school/explore-school/explore-school.story.ts`

## Вход

- Старт: [Школа](schoolHub.md)
- Уведомление [Ты больше не в группе студентов](../streams/alumniGroupExcluded.md), событие [Выпускника убрали из группы студентов](../../open-school/stream/events.md#student/alumniRemoved) → [Школа](schoolHub.md)
- Уведомление [Заявку в группу не приняли](../streams/groupJoinDeclined.md), событие [Заявка на вход отклонена](../../open-school/stream/events.md#group-participant/joinDeclined) → [Школа](schoolHub.md)
- Уведомление [Тебя исключили из группы](../streams/groupOutsiderExcluded.md), событие [Посторонний исключён из группы студентов](../../open-school/stream/events.md#group-participant/outsiderExcluded) → [Школа](schoolHub.md)
- Уведомление [Ты больше не в группе студентов](../streams/topicGroupExcluded.md), событие [Тема потока удалена](../../open-school/stream/events.md#stream/topicRemoved) → [Школа](schoolHub.md)
- Уведомление [Ты больше не в группе студентов](../streams/topicGroupExcludedOnChoice.md), событие [Студент выбрал, что дальше](../../open-school/stream/events.md#student/nextPreferenceChosen) → [Школа](schoolHub.md)
- Действие [🏫 Школа](../home/homeMenu.md#school) на экране [Главное меню](../home/homeMenu.md) → [Школа](schoolHub.md)

## Переходы

- [Школа](schoolHub.md) → [Сообщество школы](schoolCommunity.md) (👥 Сообщество), [О школе](schoolInfo.md) (ℹ️ Инфо), [Отзывы о школе](schoolReviews.md) (💬 Отзывы), [📚 Потоки курсов](../streams/streamCatalog.md) (📚 Потоки)
- [Отзывы о школе](schoolReviews.md) → [Окно отзывов](../peer-review/reviewCampaign.md) (✏️ Исправить или снять), [🕓 Прежний текст](../peer-review/reviewHistory.md) (🕓 Прежний текст), [✍️ Дописать своё](../peer-review/reviewOwnWord.md) (✍️ Дописать своё)

## Связи

- → Включает: [Сообщество школы](schoolCommunity.md), [Школа](schoolHub.md), [О школе](schoolInfo.md), [Отзывы о школе](schoolReviews.md)
- → Ведёт в сторис: [Прежний текст отзыва](../peer-review/readReviewHistory.md), [Своё слово рядом с отзывами](../peer-review/sayOwnReviewWord.md), [Отзывы после потока](../peer-review/writeFateReviews.md), [Каталог потоков](../streams/browseStreams.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Главное меню](../home/openMenu.md)

## Свойства

- `hint`: Кто мы, где учим и что говорят выпускники
- `callers`: user
- `goal`: чтобы узнать школу и решить, где учиться

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/school/schoolHub","exit":"mainMenu"}],"after":"home"}]
```
