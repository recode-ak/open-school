<!-- dmg-core docs gen — не править -->

# Мои задачи

Вид: Сторис (`story`) · id: `openSchoolUi/tasks/viewMyTasks`

Человек разбирает дела, которые ждут его: смотрит карточку дела и делает его — решает прямо на карточке или переходит туда, где его заканчивают.

Код: `platform/ui/src/tasks/view-my-tasks/view-my-tasks.story.ts`

## Вход

- Старт: [📋 Мои задачи](myTasks.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`tasks`) → [📋 Мои задачи](myTasks.md)
- Уведомление [📋 Новое дело](newCase.md), событие [Дело открыто исполнителю](../../open-school/task/events.md#task/opened) → [📋 Мои задачи](myTasks.md)
- Уведомление [📋 Дела ждут тебя](tasksReminder.md), событие [Исполнителю пора напомнить о делах](../../open-school/task/events.md#task/remindersDue) → [📋 Мои задачи](myTasks.md)
- Действие [Мои задачи](../agent/agent.md#toTasks) на экране [Агент](../agent/agent.md) → [📋 Мои задачи](myTasks.md)
- Действие [📋 Мои задачи](../home/homeMenu.md#tasks) на экране [Главное меню](../home/homeMenu.md) → [📋 Мои задачи](myTasks.md)

## Переходы

- [📋 Мои задачи](myTasks.md) → [⏸ Пауза](../learning/pauseTerm.md) (⏸ Продлить паузу, ⏸ Пауза), [Шаг занятия](../learning/studyStep.md) (▶️ К учёбе), [🎯 Итог](../mentoring/studentOutcome.md) (🏁 Поставить итог), [Окно отзывов](../peer-review/reviewCampaign.md) (✍️ Написать отзыв), [Отзыв](../peer-review/reviewInput.md) (✍️ Написать отзыв), [👤 Профиль](../profile/profile.md) (👤 Профиль), [Анкета](../questionnaire/questionnaire.md) (▶️ Продолжить анкету), [Участники без основания](../streams/groupOutsiders.md) (📋 Весь список), [⏰ Напомнить позже](../streams/keepTerm.md) (⏰ Напомнить позже), [📝 Анкета](../streams/requestQuestionnaire.md) (📝 Анкета), [Карточка потока](../streams/streamCard.md) (📋 К потоку), [📋 Мои задачи](myTasks.md) (След. ▶️, ◀️ Пред.)

## Связи

- → Включает: [📋 Мои задачи](myTasks.md)
- → Ведёт в сторис: [Профиль](../profile/viewProfile.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md), [Главное меню](../home/openMenu.md)

## Свойства

- `hint`: Дела, которые ждут тебя
- `callers`: user
- `goal`: чтобы не упустить дела, которые ждут меня

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/tasks/myTasks","exit":"mainMenu"}],"after":"home"}]
```
