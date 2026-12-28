<!-- dmg-core docs gen — не править -->

# Завершить поток

Вид: UC (`useCase`) · id: `open-school/stream/completeStream` · открыт человеку

Завершает активный поток, если у каждого студента есть исход. Сначала закрывает в polis дело «Завершить поток» и дела, чей срок вышел. Ждут только отзывы — STREAM_REVIEWS_OPEN, что-то ещё — PROJECT_INSIDE_OPEN.

Код: `platform/domain/src/stream/stream/uc/complete-stream.uc.ts`, `backend/stream/src/stream/uc/complete-stream.uc.ts`

## Связи

- → Вызывает UC: [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Открытые задачи приложения](../projects/listAppTasks.md) (внешний модуль)
- → Проверяет правило: [Поток сохранён](stream.md#noBegunStream), [Записи студентов сохранены](stream.md#noBegunStudents), [У всех студентов есть исход](stream.md#studentsSettled)
- → Публикует: [Поток завершён](events.md#stream/completed)
- → Отказывает ошибкой: [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Внутри дела ещё открыто](../projects/errors.md#project/PROJECT_INSIDE_OPEN) (внешний модуль), [Выполненным не закрыть: принято не всё или не сказано, что приняли](../projects/errors.md#project/PROJECT_STAGES_NOT_ACCEPTED) (внешний модуль), [Недопустимый переход статуса. Поток не может быть завершён.](errors.md#stream/STREAM_NOT_ACTIVE), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#stream/STREAM_POLIS_SILENT), [Поток пока не завершить: ещё открыты отзывы. Завершить можно, когда их напишут или окна закроются.](errors.md#stream/STREAM_REVIEWS_OPEN), [Записи студентов ещё сохраняются — попробуй через минуту](errors.md#stream/STREAM_STUDENTS_BEGUN), [Нельзя завершить поток: есть студенты без итога или заявки без решения. Сначала поставь итог каждому и реши по заявкам.](errors.md#stream/STREAM_STUDENTS_IN_PROGRESS)
- → Работает с агрегатом: [Поток](stream.md)
- ← Вызывает UC: [✅ Завершить](../../openSchoolUi/streams/index.md#completableTask/complete), [✅ Завершить](../../openSchoolUi/streams/streamCard.md#complete)
- ← Выполняет: [Завершает поток](../mentor-stream/index.md#finish), [Ушёл, но может вернуться](../student-path/index.md#left)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canManage` — Ментор потока или модератор: `isStreamMentor` — Ментор потока или `isModerator` — Модератор; отказ: «Недостаточно прав для управления потоком»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

_Полей нет._
