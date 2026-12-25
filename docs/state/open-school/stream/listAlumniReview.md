<!-- dmg-core docs gen — не править -->

# Пересмотр выпускников

Вид: UC (`useCase`) · id: `open-school/stream/listAlumniReview` · открыт человеку

Выпускники, которым пора решить судьбу в группе студентов школы: последний выпуск и выбор «что дальше», давние первыми.

Код: `platform/domain/src/stream/student/uc/list-alumni-review.uc.ts`, `backend/stream/src/student/uc/list-alumni-review.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Пересмотр выпускников](../../openSchoolUi/streams/alumniReview.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

_Полей нет._

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `reviewMonths` | integer | да | Срок пересмотра выпускника, месяцев |
| `alumni` | object[] (поля — в Def, отпечаток e4cf) | да | Выпускники на пересмотр: давние первыми |
