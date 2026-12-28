<!-- dmg-core docs gen — не править -->

# Запустить поток

Вид: UC (`useCase`) · id: `open-school/stream/activateStream` · открыт человеку

Переводит поток из набора в активный; зачисленные студенты получают первый шаг.

Код: `platform/domain/src/stream/stream/uc/activate-stream.uc.ts`, `backend/stream/src/stream/uc/activate-stream.uc.ts`

## Связи

- → Проверяет правило: [Поток сохранён](stream.md#noBegunStream), [Записи студентов сохранены](stream.md#noBegunStudents)
- → Публикует: [Поток запущен](events.md#stream/launched)
- → Отказывает ошибкой: [Недопустимый переход статуса. Поток не может быть запущен.](errors.md#stream/STREAM_NOT_ENROLLING), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Поток ещё сохраняется — попробуй через минуту](errors.md#stream/STREAM_POLIS_PENDING), [Записи студентов ещё сохраняются — попробуй через минуту](errors.md#stream/STREAM_STUDENTS_BEGUN)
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
