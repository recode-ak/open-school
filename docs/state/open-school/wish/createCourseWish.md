<!-- dmg-core docs gen — не править -->

# Выразить желание пройти курс

Вид: UC (`useCase`) · id: `open-school/wish/createCourseWish` · открыт человеку

Фиксирует желание пользователя пройти курс: сразу или после анкеты, если у курса она есть. Анкета открывается в polis; не открылась — желание не записано, повтор безвреден.

Код: `platform/domain/src/wish/wish/uc/create-course-wish.uc.ts`, `backend/wish/src/wish/uc/create-course-wish.uc.ts`

## Связи

- → Вызывает UC: [Запись на курс](../course/getCourseEnrollment.md), [Круг целиком](../questionnaires/getRound.md) (внешний модуль), [Ход открытых кругов](../questionnaires/listRoundProgress.md) (внешний модуль), [Открыть круг](../questionnaires/openRound.md) (внешний модуль)
- → Проверяет правило: [Курс открыт для записи](wish.md#courseEnrollable), [Одно активное желание на цель](wish.md#unique)
- → Отказывает ошибкой: [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Полиса нет](../polis/errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Id занят другим кругом](../questionnaires/errors.md#round/ROUND_ID_TAKEN) (внешний модуль), [Круга нет](../questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль), [Желание уже выражено](errors.md#wish/WISH_ALREADY_EXISTS), [Курс не найден](errors.md#wish/WISH_COURSE_NOT_FOUND)
- → Работает с агрегатом: [Желание](wish.md)
- ← Вызывает UC: [🎓 Хочу пройти курс](../../openSchoolUi/courses/courseCard.md#want), [🎓 Хочу пройти курс](../../openSchoolUi/courses/courseWish.md#want)
- ← Выполняет: [Хочет учиться](../student-path/index.md#want), [Получает анкету](../survey/index.md#started)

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
| `outcome` | "instant" \| "questionnaire" | да | Исход: желание зафиксировано сразу или начата анкета |
| `questionnaireId` | string (uuid) | нет | Начатая анкета; нет — желание зафиксировано сразу |
