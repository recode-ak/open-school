<!-- dmg-core docs gen — не править -->

# Взять паузу в учёбе

Вид: UC (`useCase`) · id: `open-school/stream/takePause` · открыт человеку

Студент берёт паузу в учёбе на срок (1d–90d) или продлевает идущую или кончившуюся сегодня (после занятия — и «как было»): пока пауза идёт, о простое не пишут. Паузу берёт только сам студент. Дни пауз за поток — не больше срока без занятий потока. Отказ, если студент не учится, поток не начался, программа пройдена, идёт занятие, пауза уже изменилась или срок больше остатка.

Код: `platform/domain/src/stream/student/uc/take-pause.uc.ts`, `backend/stream/src/student/uc/take-pause.uc.ts`

## Связи

- → Публикует: [Пауза продлена](events.md#student/pauseExtended), [Студент взял паузу](events.md#student/pauseTaken)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Студент прошёл программу и ждёт итога](errors.md#student/STUDENT_AWAITS_OUTCOME), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](errors.md#student/STUDENT_NOT_STUDYING), [Пауза уже изменилась — экран обновлён.](errors.md#student/STUDENT_PAUSE_CHANGED), [Такой срок не подходит — в потоке на паузу осталось меньше.](errors.md#student/STUDENT_PAUSE_TOO_LONG), [Сейчас идёт занятие — паузу можно взять, когда завершишь занятие.](errors.md#student/STUDENT_SESSION_RUNNING), [Поток ещё не начался — занятия откроются со стартом.](errors.md#student/STUDENT_STREAM_NOT_STARTED)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [Срок паузы](../../openSchoolUi/learning/pauseTerm.md#term), [✍️ Свой срок](../../openSchoolUi/learning/pauseTerm.md#write)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canPause` — Сам студент; отказ: «Паузу берёт только сам студент»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `term` | string \| "asBefore" | да | Срок паузы (1w, 10d; от 1d до 90d) или asBefore — «как было»: прежний конец паузы, кончившейся занятием сегодня |
| `seenUntil` | integer | нет | Время конца продлеваемой паузы (идёт или кончилась сегодня), который видел человек; нет — паузы не видел |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `result` | "taken" \| "extended" | да | Что вышло: новая пауза или продление идущей |
| `until` | integer | да | Время конца паузы: начало дня школы после последнего дня |
| `lastDay` | string | да | Последний день паузы — ГГГГ-ММ-ДД дня школы |
| `lapseAfter` | object (поля — в Def) | нет | Даты цепочки после паузы — моменты обхода; есть, если до паузы было предупреждение о записи |
