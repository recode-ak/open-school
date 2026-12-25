<!-- dmg-core docs gen — не править -->

# Попытки записаться на поток

Вид: UC (`useCase`) · id: `open-school/stream/getEnrollmentAttempts` · открыт человеку

Сколько попыток ввести кодовое слово осталось вызывающему и до какого времени запись закрыта.

Код: `platform/domain/src/stream/enrollment-attempt/uc/get-enrollment-attempts.uc.ts`, `backend/stream/src/enrollment-attempt/uc/get-enrollment-attempts.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Попытки ввода кодового слова](enrollment-attempt.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [📝 Запись на поток](../../openSchoolUi/streams/streamEnroll.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `attemptsLeft` | integer | да | оставшихся попыток |
| `lockedUntil` | integer | нет | Время окончания блокировки записи |
