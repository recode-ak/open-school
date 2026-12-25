<!-- dmg-core docs gen — не править -->

# Шаги уроков

Вид: UC (`useCase`) · id: `open-school/course/getStepsByLessons` · открыт человеку

Шаги уроков по порядку прохождения — для навигации по уроку; невидимые шаги пропускаются.

Код: `platform/domain/src/course/step/uc/get-steps-by-lessons.uc.ts`, `backend/course/src/step/uc/get-steps-by-lessons.uc.ts`

## Связи

- → Работает с агрегатом: [Шаг](step.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Карточка урока](../../openSchoolUi/courses/lessonCard.md), [Карточка проекта](../../openSchoolUi/courses/projectCard.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `lessonIds` | string (uuid)[] | да | Уроки |

### `output`

Словарь по ключу:

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор шага |
| `description` | string | да | Описание шага |
| `status` | "draft" \| "published" \| "archived" | да | Статус шага: черновик, опубликован, в архиве |
