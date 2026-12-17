<!-- dmg-core docs gen — не править -->

# Заполнение анкеты

Вид: Сторис (`story`) · id: `openSchoolUi/questionnaire/fillQuestionnaire`

Респондент принимает приглашение, отвечает на вопросы по одному и получает итог.

Код: `platform/ui/src/questionnaire/fill-questionnaire/fill-questionnaire.story.ts`

## Вход

- Старт: [Анкета](questionnaire.md)
- Уведомление [Продолжим анкету](questionnaireContinue.md), событие [Приглашение продолжить анкету](../../open-school/questionnaire/events.md#questionnaire/continueInvite) → [Анкета](questionnaire.md)
- Уведомление [Приглашение на анкету](questionnaireInvited.md), событие [Респондент приглашён пройти анкету](../../open-school/questionnaire/events.md#questionnaire/invited) → [Анкета](questionnaire.md)
- Действие [🎓 Хочу пройти курс](../courses/courseCard.md#want) на экране [Карточка курса](../courses/courseCard.md) → [Анкета](questionnaire.md)
- Действие [▶️ Продолжить анкету](../courses/courseWish.md#questionnaire) на экране [Желание пройти курс](../courses/courseWish.md) → [Анкета](questionnaire.md)
- Действие [🎓 Хочу пройти курс](../courses/courseWish.md#want) на экране [Желание пройти курс](../courses/courseWish.md) → [Анкета](questionnaire.md)
- Вариант [▶️ Продолжить анкету](index.md#questionnaireTask/continue) на экране [📋 Мои задачи](../tasks/myTasks.md) → [Анкета](questionnaire.md)

## Переходы

- [Анкета](questionnaire.md) → [Анкета](questionnaire.md) (▶️ Начать анкету, Отметить вариант)

## Связи

- → Включает: [Анкета](questionnaire.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Каталог курсов](../courses/browseCourses.md), [Желание пройти курс](../courses/wishCourse.md)

## Свойства

- `hint`: Ответь на вопросы анкеты, чтобы желание пройти курс закрепилось
- `callers`: user
- `goal`: чтобы записать желание пройти курс

### `outcomes`

```json
[{"name":"completed","label":"✅ Анкета пройдена","description":"Желание пройти курс закреплено.","exits":[{"screen":"openSchoolUi/questionnaire/questionnaire","exit":"completed"}],"after":"back"},{"name":"reconsidered","label":"🙅 Анкета закрыта","description":"Захочешь — нажми «Хочу» в карточке курса снова.","exits":[{"screen":"openSchoolUi/questionnaire/questionnaire","exit":"reconsidered"}],"after":"back"},{"name":"abandoned","label":"⏹ Анкета прервана","description":"Начать заново можно в карточке курса.","exits":[{"screen":"openSchoolUi/questionnaire/questionnaire","exit":"abandoned"}],"after":"back"},{"name":"skipped","label":"⏭️ Анкета пропущена","description":"Приглашение закрыто.","exits":[{"screen":"openSchoolUi/questionnaire/questionnaire","exit":"skipped"}],"after":"back"}]
```
