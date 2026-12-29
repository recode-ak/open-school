<!-- dmg-core docs gen — не править -->

# Запустить анкету

Вид: UC (`useCase`) · id: `open-school/questionnaire/startQuestionnaire`

Создаёт обычную анкету сразу в работе, публикует started и возвращает её идентификатор. Дело «Завершить анкету» сначала открывается в polis: он молчит — анкета не начата. Вызывается владельцем анкеты (wish) за респондента.

Код: `platform/domain/src/questionnaire/questionnaire/uc/start-questionnaire.uc.ts`, `backend/questionnaire/src/questionnaire/uc/start-questionnaire.uc.ts`

## Связи

- → Вызывает UC: [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Публикует: [Анкета запущена](events.md#questionnaire/started)
- → Работает с агрегатом: [Анкета](questionnaire.md)
- ← Вызывает UC: [Выразить желание пройти курс](../wish/createCourseWish.md)
- ← Выполняет: [Получает анкету](../survey/index.md#started)

## Свойства

- `type`: command
- `callers`: system
- `policy`: `hasRespondent` — Человек-респондент; отказ: «Анкету можно запустить только за человека-респондента.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `pool` | object (поля — в Def, отпечаток 2ce6) | да | Пул вопросов анкеты |
| `ownerInfo` | object | да | Данные владельца анкеты; известный ключ — `courseId` (выборка анкет по курсу, курс задачи «Завершить анкету»), прочее модуль не толкует и передаёт как есть |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `questionnaireId` | string (uuid) | да | Созданная анкета |
