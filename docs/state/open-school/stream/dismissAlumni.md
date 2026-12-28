<!-- dmg-core docs gen — не править -->

# Убрать выпускников из группы

Вид: UC (`useCase`) · id: `open-school/stream/dismissAlumni` · открыт человеку

Организатор школы убирает выбранных выпускников из группы студентов: основание выпускника снимается навсегда, окончательное решение — у записи.

Код: `platform/domain/src/stream/student/uc/dismiss-alumni.uc.ts`, `backend/stream/src/student/uc/dismiss-alumni.uc.ts`

## Связи

- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Выпускника убрали из группы студентов](events.md#student/alumniRemoved)
- → Отказывает ошибкой: [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🚪 Убрать выбранных](../../openSchoolUi/streams/alumniReview.md#dismiss)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canDecide` — Организатор школы или модератор: `isSchoolOrganizer` — Организатор школы или `isModerator` — Модератор; отказ: «Решать по группе студентов может организатор школы»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | Выпускники, которых убираем из группы |

### `output`

_Полей нет._
