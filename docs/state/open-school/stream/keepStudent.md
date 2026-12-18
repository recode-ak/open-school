<!-- dmg-core docs gen — не править -->

# Оставить студента в потоке

Вид: UC (`useCase`) · id: `open-school/stream/keepStudent` · открыт человеку

Ментор потока оставляет студента, который не занимается: со сроком напоминания (1d–8w) или без срока до нового простоя; студенту приходит уведомление. Отказ, если студент на паузе, снова занимается, не учится, ждёт итога или решение уже принято.

Код: `platform/domain/src/stream/student/uc/keep-student.uc.ts`, `backend/stream/src/student/uc/keep-student.uc.ts`

## Связи

- → Публикует: [Ментор оставил студента в потоке](events.md#student/mentorKept)
- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Решение «Оставить» уже принято](errors.md#student/STUDENT_ALREADY_KEPT), [Студент прошёл программу и ждёт итога](errors.md#student/STUDENT_AWAITS_OUTCOME), [Студент снова занимается](errors.md#student/STUDENT_IDLE_RESUMED), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND), [Студент уже не учится в потоке.](errors.md#student/STUDENT_NOT_STUDYING), [Студент на паузе — решать не о чем.](errors.md#student/STUDENT_ON_PAUSE)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [🔕 Не напоминать](../../openSchoolUi/streams/keepTerm.md#silent), [Через две недели](../../openSchoolUi/streams/keepTerm.md#twoWeeks), [Через неделю](../../openSchoolUi/streams/keepTerm.md#week), [✍️ Свой срок](../../openSchoolUi/streams/keepTerm.md#write)

## Свойства

- `type`: command
- `callers`: user
- `policy`: `canKeep` — Ментор потока: `isStreamMentor` — Ментор потока; отказ: «Оставить студента может только ментор потока»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `remindIn` | string | нет | Через сколько напомнить ментору: 5d — пять дней, 2w — две недели; от 1d до 8w |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `until` | integer | нет | Время с какого момента напомнить ментору; нет — без срока |
