<!-- dmg-core docs gen — не править -->

# Номер следующего потока

Вид: UC (`useCase`) · id: `open-school/stream/getNextStreamNumber` · открыт человеку

Какой номер школа выдаст следующему потоку: последний выданный + 1, а пока выдачи не было — основание нумерации + 1.

Код: `platform/domain/src/stream/stream-numerator/uc/get-next-stream-number.uc.ts`, `backend/stream/src/stream-numerator/uc/get-next-stream-number.uc.ts`

## Связи

- → Работает с агрегатом: [Нумератор потоков школы](stream-numerator.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [📝 Новый поток](../../openSchoolUi/streams/streamCreate.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `number` | integer | да | номера следующего потока школы |
