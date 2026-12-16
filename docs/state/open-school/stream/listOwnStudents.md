<!-- dmg-core docs gen — не править -->

# Мои записи

Вид: UC (`useCase`) · id: `open-school/stream/listOwnStudents` · открыт человеку

Все записи вызывающего с потоками: живая первой, затем свежие сверху; законченные итогом или уходом тоже.

Код: `platform/domain/src/stream/student/uc/list-own-students.uc.ts`, `backend/stream/src/student/uc/list-own-students.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Читает UC: [Главное меню](../../openSchoolUi/home/homeMenu.md), [🎓 Моя учёба](../../openSchoolUi/learning/studyHub.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

_Полей нет._

### `output`

Массив:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `student` | object (поля — в Def) | да | Запись вызывающего |  |
| `stream` | object (поля — в Def) | нет | Поток записи | внутри: служебное |
