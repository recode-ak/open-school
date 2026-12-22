<!-- dmg-core docs gen — не править -->

# Указать исход студента

Вид: UC (`useCase`) · id: `open-school/stream/completeStudent` · открыт человеку

Фиксирует исход студента в потоке: пройден (advanced), пройден, но не освоен (not_advanced) или не пройден (unfinished).

Код: `platform/domain/src/stream/student/uc/complete-student.uc.ts`, `backend/stream/src/student/uc/complete-student.uc.ts`

## Связи

- → Публикует: [Студент завершил модуль потока](events.md#student/completed), [Студент выбрал, что дальше](events.md#student/nextPreferenceChosen), [Ментор сменил исход модуля](events.md#student/outcomeChanged)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Нельзя завершить студента: он не учится.](errors.md#student/STUDENT_NOT_COMPLETABLE), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [✅ Пройден](../../openSchoolUi/mentoring/studentOutcome.md#advanced), [🟡 Пройден, но не освоен](../../openSchoolUi/mentoring/studentOutcome.md#notAdvanced), [❌ Не пройден](../../openSchoolUi/mentoring/studentOutcome.md#unfinished)
- ← Выполняет: [Ставит итоги](../mentor-stream/index.md#outcomes), [Выбирает, что дальше](../student-path/index.md#next), [Ждёт итога](../student-path/index.md#result), [Учится](../student-path/index.md#study)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canComplete` — Ментор потока или администратор: `isStreamMentor` — Ментор потока или `isAdmin` — Администратор; отказ: «Недостаточно прав для завершения студента»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `outcome` | "advanced" \| "not_advanced" \| "unfinished" | да | исхода |

### `output`

_Полей нет._
