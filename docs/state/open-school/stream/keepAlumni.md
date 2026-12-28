<!-- dmg-core docs gen — не править -->

# Оставить выпускников в группе

Вид: UC (`useCase`) · id: `open-school/stream/keepAlumni` · открыт человеку

Организатор школы оставляет выбранных выпускников в группе студентов; срок следующего пересмотра считается от этого решения.

Код: `platform/domain/src/stream/student/uc/keep-alumni.uc.ts`, `backend/stream/src/student/uc/keep-alumni.uc.ts`

## Связи

- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Отказывает ошибкой: [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Оставить выбранных](../../openSchoolUi/streams/alumniReview.md#keep)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | Выпускники, которые остаются в группе |

### `output`

_Полей нет._
