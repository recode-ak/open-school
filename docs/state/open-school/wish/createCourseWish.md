<!-- dmg-core docs gen — не править -->

# Выразить желание пройти курс

Вид: UC (`useCase`) · id: `open-school/wish/createCourseWish` · открыт человеку

Фиксирует желание пользователя пройти курс: сразу или после анкеты, если у курса есть пул анкеты.

Код: `platform/domain/src/wish/wish/uc/create-course-wish.uc.ts`, `backend/wish/src/wish/uc/create-course-wish.uc.ts`

## Связи

- → Вызывает UC: [Запись на курс](../course/getCourseEnrollment.md), [Запустить анкету](../questionnaire/startQuestionnaire.md)
- → Проверяет правило: [Курс открыт для записи](wish.md#courseEnrollable), [Одно активное желание на цель](wish.md#unique)
- → Отказывает ошибкой: [Желание уже выражено](errors.md#wish/WISH_ALREADY_EXISTS), [Курс не найден](errors.md#wish/WISH_COURSE_NOT_FOUND)
- → Работает с агрегатом: [Желание](wish.md)
- ← Вызывает UC: [🎓 Хочу пройти курс](../../openSchoolUi/courses/courseCard.md#want), [🎓 Хочу пройти курс](../../openSchoolUi/courses/courseWish.md#want)
- ← Выполняет: [Хочет учиться](../student-path/index.md#want)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Идентификатор курса |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "instant" \| "questionnaire" | да | Исход: желание зафиксировано сразу или запущена анкета |
| `questionnaireId` | string (uuid) | нет | Запущенная анкета; нет — желание зафиксировано сразу |
