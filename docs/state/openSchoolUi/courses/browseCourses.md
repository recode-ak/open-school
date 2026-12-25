<!-- dmg-core docs gen — не править -->

# Каталог курсов

Вид: Сторис (`story`) · id: `openSchoolUi/courses/browseCourses`

Человек смотрит курсы школы и их уровни: этапы, модули, проекты и уроки; на карточке курса выражает желание пройти.

Код: `platform/ui/src/courses/browse-courses/browse-courses.story.ts`

## Вход

- Старт: [Карточка курса](courseCard.md)
- Вход приложения [Бот платформы](../../index.md#openSchoolBot) (`courses`) → [Карточка курса](courseCard.md)
- Действие [Курсы](../agent/agent.md#toCourses) на экране [Агент](../agent/agent.md) → [Карточка курса](courseCard.md)
- Действие [📖 Курсы](../home/homeMenu.md#courses) на экране [Главное меню](../home/homeMenu.md) → [Карточка курса](courseCard.md)

## Переходы

- [Карточка курса](courseCard.md) → [Карточка курса](courseCard.md) (След. курс ▶️, ◀️ Пред. курс), [Желание пройти курс](courseWish.md) (🎯 Моё желание, 🎓 Хочу пройти курс), [Карточка модуля](moduleCard.md) (Открыть модуль), [Карточка этапа](stageCard.md) (Открыть этап), [Анкета](../questionnaire/questionnaire.md) (🎓 Хочу пройти курс)
- [Карточка урока](lessonCard.md) → [Карточка урока](lessonCard.md) (След. урок ▶️, ◀️ Пред. урок)
- [Карточка модуля](moduleCard.md) → [Карточка модуля](moduleCard.md) (След. модуль ▶️, ◀️ Пред. модуль), [Карточка проекта](projectCard.md) (Открыть проект)
- [Карточка проекта](projectCard.md) → [Карточка урока](lessonCard.md) (Открыть урок), [Карточка проекта](projectCard.md) (След. проект ▶️, ◀️ Пред. проект)
- [Карточка этапа](stageCard.md) → [Карточка модуля](moduleCard.md) (Открыть модуль), [Карточка этапа](stageCard.md) (След. этап ▶️, ◀️ Пред. этап)

## Связи

- → Включает: [Карточка курса](courseCard.md), [Карточка урока](lessonCard.md), [Карточка модуля](moduleCard.md), [Карточка проекта](projectCard.md), [Карточка этапа](stageCard.md)
- → Ведёт в сторис: [Желание пройти курс](wishCourse.md), [Заполнение анкеты](../questionnaire/fillQuestionnaire.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md), [Главное меню](../home/openMenu.md)

## Свойства

- `hint`: Смотри, чему учат на курсах, и запишись на подходящий
- `callers`: user
- `goal`: чтобы выбрать курс и увидеть, чему в нём учат

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню.","exits":[{"screen":"openSchoolUi/courses/courseCard","exit":"mainMenu"}],"after":"home"}]
```
