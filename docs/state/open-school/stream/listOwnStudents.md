<!-- dmg-core docs gen — не править -->

# Мои записи

Вид: UC (`useCase`) · id: `open-school/stream/listOwnStudents` · открыт человеку

Все записи вызывающего с потоками: живая первой, затем свежие сверху; законченные итогом или уходом тоже. У ушедшего с ждущей просьбой вернуться — когда он попросился.

Код: `platform/domain/src/stream/student/uc/list-own-students.uc.ts`, `backend/stream/src/student/uc/list-own-students.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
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
| `student` | object (поля — в Def, отпечаток 2681) | да | Запись вызывающего |  |
| `stream` | object (поля — в Def, отпечаток ab14) | нет | Поток записи | внутри: служебное |
| `returnAskedAt` | integer | нет | Время подачи ждущей просьбы вернуться; не ждёт — нет (в виде записи просьбы нет) |  |
