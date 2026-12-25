<!-- dmg-core docs gen — не править -->

# Спросить агента

Вид: Сторис (`story`) · id: `openSchoolUi/agent/askAgent`

Пользователь спрашивает приложение своими словами.

## Вход

- Старт: [Агент](agent.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`agent`) → [Агент](agent.md)
- Действие [Спросить](../school/aboutAgent.md#ask) на экране [Как работает агент](../school/aboutAgent.md) → [Агент](agent.md)

## Переходы

- [Агент](agent.md) → [Карточка курса](../courses/courseCard.md) (Курсы), [🎓 Моя учёба](../learning/studyHub.md) (Моя учёба), [📋 Мои потоки](../mentoring/mentorStreams.md) (Мои потоки), [👤 Профиль](../profile/profile.md) (Профиль), [Как работает агент](../school/aboutAgent.md) (Как работает агент), [📋 Мои задачи](../tasks/myTasks.md) (Мои задачи)

## Связи

- → Включает: [Агент](agent.md)
- → Ведёт в сторис: [Каталог курсов](../courses/browseCourses.md), [Моя учёба](../learning/myStudy.md), [Мои потоки](../mentoring/myStreams.md), [Профиль](../profile/viewProfile.md), [Как работает агент](../school/howAgentWorks.md), [Мои задачи](../tasks/viewMyTasks.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Как работает агент](../school/howAgentWorks.md)

## Свойства

- `callers`: user
- `goal`: чтобы узнать о своём деле своими словами

### `outcomes`

```json
[{"name":"finished","label":"Разговор окончен","description":"Пользователь вышел из разговора.","exits":[{"screen":"openSchoolUi/agent/agent","exit":"finished"}],"after":"home"}]
```
