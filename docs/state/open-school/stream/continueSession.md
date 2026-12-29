<!-- dmg-core docs gen — не править -->

# Продолжить занятие

Вид: UC (`useCase`) · id: `open-school/stream/continueSession` · открыт человеку

Сбрасывает таймер идущего занятия по ответу студента: занятие остаётся открытым.

Код: `platform/domain/src/stream/student/uc/continue-session.uc.ts`, `backend/stream/src/student/uc/continue-session.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Учёба возобновлена](events.md#student/studyResumed)
- → Отказывает ошибкой: [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Занятие уже закрыто. Начни новое в разделе «🎓 Моя учёба».](errors.md#student/STUDENT_SESSION_NOT_OPEN), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](errors.md#student/STUDENT_STUDY_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [▶️ Продолжаю](../../openSchoolUi/learning/sessionReminder.md#continue)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `isSelf` — Сам студент; отказ: «Отметить шаг, вести занятие, выйти из потока или попроситься обратно может только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `idleMinutes` | integer | да | Минут без действий до автозакрытия занятия |
