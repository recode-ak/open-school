<!-- dmg-core docs gen — не править -->

# Запустить поток

Вид: UC (`useCase`) · id: `open-school/stream/activateStream` · открыт человеку

Переводит поток из набора в активный; зачисленные студенты получают первый шаг. Последним закрывает в polis дело «Запустить поток».

Код: `platform/domain/src/stream/stream/uc/activate-stream.uc.ts`, `backend/stream/src/stream/uc/activate-stream.uc.ts`

## Связи

- → Вызывает UC: [Закрыть набор](../polis/closeEnrollment.md) (внешний модуль), [Войти из родителя](../polis/enterPolis.md) (внешний модуль), [Полис](../polis/getPolis.md) (внешний модуль), [Завести цель внутри цели](../projects/addGoal.md) (внешний модуль), [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Закрыть проект выполненным](../projects/completeProject.md) (внешний модуль), [Завести проект](../projects/createProject.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль), [Начать вложенную цель](../projects/startGoal.md) (внешний модуль), [Остановить проект](../projects/stopProject.md) (внешний модуль), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)
- → Проверяет правило: [Поток сохранён](stream.md#noBegunStream), [Записи студентов сохранены](stream.md#noBegunStudents)
- → Публикует: [Поток запущен](events.md#stream/launched)
- → Отказывает ошибкой: [Полис закрыт](../polis/errors.md#polis/POLIS_CLOSED) (внешний модуль), [Человек не найден](../polis/errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль), [Внутри дела ещё открыто](../projects/errors.md#project/PROJECT_INSIDE_OPEN) (внешний модуль), [Выполненным не закрыть: принято не всё или не сказано, что приняли](../projects/errors.md#project/PROJECT_STAGES_NOT_ACCEPTED) (внешний модуль), [Недопустимый переход статуса. Поток не может быть запущен.](errors.md#stream/STREAM_NOT_ENROLLING), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Ответ задерживается. Мы доделаем сами, а не выйдет — напишем. Нажимать ещё раз не нужно](errors.md#stream/STREAM_POLIS_SILENT), [Записи студентов ещё сохраняются — попробуй через минуту](errors.md#stream/STREAM_STUDENTS_BEGUN)
- → Работает с агрегатом: [Поток](stream.md)
- ← Вызывает UC: [🚀 Запустить](../../openSchoolUi/streams/index.md#startDueTask/activate), [🚀 Запустить](../../openSchoolUi/streams/streamCard.md#activate)
- ← Выполняет: [Запускает поток](../mentor-stream/index.md#launch), [Ждёт запуска потока](../student-path/index.md#start)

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
