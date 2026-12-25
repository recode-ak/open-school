<!-- dmg-core docs gen — не править -->

# Запись студента

Вид: UC (`useCase`) · id: `open-school/stream/getStudent`

Запись студента в потоке по идентификатору — для соседних модулей; записи нет — пусто.

Код: `platform/domain/src/stream/student/uc/get-student.uc.ts`, `backend/stream/src/student/uc/get-student.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [Анкета подавшего заявку](../wish/getRequestQuestionnaire.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `student` | object (поля — в Def, отпечаток 2681) | нет | Запись студента |
