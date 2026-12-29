<!-- dmg-core docs gen — не править -->

# Вернуть занятие

Вид: UC (`useCase`) · id: `open-school/stream/returnSession` · открыт человеку

Снова открывает последнее занятие, закрытое по таймеру, если окно возврата не прошло; открытое занятие в другом потоке человека закрывает с итогом, как «Закончить». Идущую паузу возврат кончает.

Код: `platform/domain/src/stream/student/uc/return-session.uc.ts`, `backend/stream/src/student/uc/return-session.uc.ts`

## Связи

- → Вызывает UC: [Закрыть задачу приложения](../projects/closeAppTask.md) (внешний модуль), [Открыть задачу приложения](../projects/openAppTask.md) (внешний модуль)
- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Занятие закончено](events.md#student/sessionClosed), [Учёба возобновлена](events.md#student/studyResumed)
- → Отказывает ошибкой: [Возвращать нечего: занятие не было закрыто по таймеру.](errors.md#student/STUDENT_NOTHING_TO_RETURN), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING), [Вернуть занятие уже нельзя: прошло больше 3 часов. Начни новое — «🎓 Моя учёба».](errors.md#student/STUDENT_RETURN_EXPIRED), [Ты уже начал новое занятие — прошлое вернуть нельзя.](errors.md#student/STUDENT_SESSION_SUPERSEDED), [Учёба в этом потоке уже закончена — шаг отметить нельзя.](errors.md#student/STUDENT_STUDY_CLOSED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [↩️ Я занимался — вернуть](../../openSchoolUi/learning/sessionTimedOut.md#return), [↩️ Вернуть занятие](../../openSchoolUi/learning/studyHub.md#returnSession)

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
| `closedElsewhere` | object (поля — в Def, отпечаток afde) | нет | Итог занятия, закрытого началом или возвратом занятия в другом потоке |
| `pauseEnded` | object (поля — в Def, отпечаток c55e) | нет | Пауза, которую кончило это действие; нет — паузы не было |
