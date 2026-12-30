<!-- dmg-core docs gen — не править -->

# Курс

Вид: UC (`useCase`) · id: `open-school/course/getCourse` · открыт человеку

Курс по идентификатору: программа из модулей и этапы, любого статуса.

Код: `platform/domain/src/course/course/uc/get-course.uc.ts`, `backend/course/src/course/uc/get-course.uc.ts`

## Связи

- → Отказывает ошибкой: [Курс не найден](errors.md#course/COURSE_NOT_FOUND)
- → Работает с агрегатом: [Курс](course.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Вызывает UC: [Итоги курса](../stream/getCourseOutcomes.md), [Использование курса](../stream/getCourseUsage.md)
- ← Читает UC: [Карточка курса](../../openSchoolUi/courses/courseCard.md), [Желание пройти курс](../../openSchoolUi/courses/courseWish.md), [Карточка урока](../../openSchoolUi/courses/lessonCard.md), [Карточка модуля](../../openSchoolUi/courses/moduleCard.md), [Карточка проекта](../../openSchoolUi/courses/projectCard.md), [Карточка этапа](../../openSchoolUi/courses/stageCard.md), [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md), [Желание подтверждено](../../openSchoolUi/courses/wishConfirmed.md), [Открылся набор](../../openSchoolUi/courses/wishInvited.md), [Начатая анкета](../../openSchoolUi/questionnaire/index.md#courseQuestionnaireTask), [Продолжим анкету](../../openSchoolUi/questionnaire/questionnaireContinue.md), [Начатая анкета, перенесённая](../../openSchoolUi/questionnaire/index.md#questionnaireTask), [📝 Анкета](../../openSchoolUi/streams/requestQuestionnaire.md)

## Свойства

- `type`: query
- `callers`: user, guest, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Идентификатор курса |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `title` | string | да | Заголовок курса |
| `description` | string | да | Описание курса |
| `authorId` | string (uuid) | да | Идентификатор автора |
| `status` | "draft" \| "published" \| "archived" | да | Статус курса: черновик, опубликован, в архиве |
| `moduleIds` | string (uuid)[] | да | Программа: модули по порядку прохождения |
| `stages` | object[] (поля — в Def, отпечаток cc36) | да | Этапы курса по порядку прохождения |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
