<!-- dmg-core docs gen — не править -->

# На мне

Вид: Сторис (`story`) · id: `openSchoolUi/tasks/viewMyTasks`

Человек разбирает задачи, которые ждут его: смотрит карточку задачи и делает её — решает прямо на карточке или переходит туда, где её заканчивают.

Код: `platform/ui/src/tasks/view-my-tasks/view-my-tasks.story.ts`

## Вход

- Старт: [📋 На мне](myTasks.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`tasks`) → [📋 На мне](myTasks.md)
- Уведомление [📋 Новая задача](newCase.md), событие [Человеку досталась новая задача](../../open-school/task/events.md#task-mark/opened) → [📋 На мне](myTasks.md)
- Уведомление [📋 Задачи ждут тебя](tasksReminder.md), событие [Человеку пора напомнить о задачах](../../open-school/task/events.md#task-mark/remindersDue) → [📋 На мне](myTasks.md)
- Действие [На мне](../agent/agent.md#toTasks) на экране [Агент](../agent/agent.md) → [📋 На мне](myTasks.md)
- Действие [📋 На мне](../home/homeMenu.md#tasks) на экране [Главное меню](../home/homeMenu.md) → [📋 На мне](myTasks.md)

## Переходы

- [📋 На мне](myTasks.md) → [⏸ Пауза](../learning/pauseTerm.md) (⏸ Продлить паузу, ⏸ Пауза), [Шаг занятия](../learning/studyStep.md) (▶️ К учёбе), [🎯 Итог](../mentoring/studentOutcome.md) (🏁 Поставить итог), [Окно отзывов](../peer-review/reviewCampaign.md) (✍️ Написать отзыв), [Отзыв](../peer-review/reviewInput.md) (✍️ Написать отзыв), [👤 Профиль](../profile/profile.md) (👤 Профиль), [Анкета](../questionnaire/questionnaire.md) (▶️ Продолжить анкету), [Участники без основания](../streams/groupOutsiders.md) (📋 Весь список), [⏰ Напомнить позже](../streams/keepTerm.md) (⏰ Напомнить позже), [📝 Анкета](../streams/requestQuestionnaire.md) (📝 Анкета), [Карточка потока](../streams/streamCard.md) (📋 К потоку), [📋 На мне](myTasks.md) (След. ▶️, ◀️ Пред.)

## Связи

- → Включает: [📋 На мне](myTasks.md)
- → Ведёт в сторис: [Профиль](../profile/viewProfile.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md), [Главное меню](../home/openMenu.md)

## Свойства

- `hint`: Задачи, которые ждут тебя
- `callers`: user
- `goal`: чтобы не упустить задачи, которые ждут меня

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/tasks/myTasks","exit":"mainMenu"}],"after":"home"}]
```
