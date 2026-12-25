<!-- dmg-core docs gen — не править -->

# Мои потоки

Вид: Сторис (`story`) · id: `openSchoolUi/mentoring/myStreams`

Ментор видит потоки, которые ведёт: набор и идущие по умолчанию, завершённые, архив или все; открывает поток или начинает новый.

Код: `platform/ui/src/mentoring/my-streams/my-streams.story.ts`

## Вход

- Старт: [📋 Мои потоки](mentorStreams.md)
- Действие [Мои потоки](../agent/agent.md#toStreams) на экране [Агент](../agent/agent.md) → [📋 Мои потоки](mentorStreams.md)
- Действие [🛠️ Менторинг](../home/homeMenu.md#mentoring) на экране [Главное меню](../home/homeMenu.md) → [📋 Мои потоки](mentorStreams.md)
- Действие [📋 Мои потоки](../streams/streamCard.md#myStreams) на экране [Карточка потока](../streams/streamCard.md) → [📋 Мои потоки](mentorStreams.md)
- Действие [📋 Мои потоки](../streams/streamCreate.md#myStreams) на экране [📝 Новый поток](../streams/streamCreate.md) → [📋 Мои потоки](mentorStreams.md)
- Действие [📋 Мои потоки](../streams/streamModulePick.md#myStreams) на экране [📦 Модуль потока](../streams/streamModulePick.md) → [📋 Мои потоки](mentorStreams.md)

## Переходы

- [📋 Мои потоки](mentorStreams.md) → [💬 Мои отзывы](../peer-review/reviewHub.md) (✍️ Написать отзывы), [Карточка потока](../streams/streamCard.md) (Открыть поток), [📦 Модуль потока](../streams/streamModulePick.md) (➕ Создать поток)

## Связи

- → Включает: [📋 Мои потоки](mentorStreams.md)
- → Ведёт в сторис: [Отзывы](../peer-review/writeReviews.md), [Новый поток](../streams/newStream.md), [Поток](../streams/viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md), [Главное меню](../home/openMenu.md), [Новый поток](../streams/newStream.md), [Поток](../streams/viewStream.md)

## Свойства

- `hint`: Потоки, которые ты ведёшь
- `callers`: user
- `goal`: чтобы быстро найти свой поток или открыть новый

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Ментор открывает главное меню из списка своих потоков.","exits":[{"screen":"openSchoolUi/mentoring/mentorStreams","exit":"mainMenu"}],"after":"home"}]
```
