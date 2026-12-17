<!-- dmg-core docs gen — не править -->

# Простой студента

Вид: UC (`useCase`) · id: `open-school/stream/getStudentIdle` · открыт человеку

Простой записи студента для дел «Учёба стоит» и «не занимается»: дни без занятий, ждут ли дела, когда сообщено студенту и ментору, решение «Оставить», прогресс, текущий шаг, даты предупреждения и записи «перестал учиться», пауза и последние дни готовых сроков паузы. Видят сам студент и ментор потока.

Код: `platform/domain/src/stream/student/uc/get-student-idle.uc.ts`, `backend/stream/src/student/uc/get-student-idle.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND), [Студент не найден](errors.md#student/STUDENT_NOT_FOUND)
- → Работает с агрегатом: [Студент](student.md)
- ← Читает UC: [⏸ Пауза](../../openSchoolUi/learning/pauseTerm.md), [Учёба стоит](../../openSchoolUi/learning/index.md#studyStalledTask), [🤝 Оставить](../../openSchoolUi/streams/keepTerm.md), [Записали «перестал учиться»](../../openSchoolUi/streams/lapseRecorded.md), [Скоро запишем «перестал учиться»](../../openSchoolUi/streams/lapseWarning.md), [Студент не занимается](../../openSchoolUi/streams/index.md#studentIdleTask), [Ментор оставил в потоке](../../openSchoolUi/streams/studentKept.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canSeeIdle` — Сам студент или ментор потока: `isSelf` — Сам студент или `isStreamMentor` — Ментор потока; отказ: «Простой студента видят только сам студент и ментор потока»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `studentId` | string (uuid) | да | Идентификатор записи студента |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `userId` | string (uuid) | да | Идентификатор студента |
| `streamId` | string (uuid) | да | Идентификатор потока |
| `days` | integer | да | полных дней без активности на момент запроса |
| `stalled` | boolean | да | дело «Учёба стоит» ждёт студента |
| `idle` | boolean | да | дело «не занимается» ждёт ментора |
| `studentNoticedAt` | integer | нет | Время когда студенту сообщено о простое |
| `mentorNoticedAt` | integer | нет | Время когда ментору сообщено о простое |
| `keep` | object (поля — в Def) | нет | Решение ментора «Оставить»; нет — не решал в этот простой |
| `progress` | object (поля — в Def) | да | Прогресс по программе потока |
| `next` | object (поля — в Def) | нет | Текущий шаг живой записи; программа пройдена — пусто |
| `lapse` | object (поля — в Def) | нет | Даты цепочки срока без занятий; нет — простой не идёт или неизвестно его начало |
| `pause` | object (поля — в Def) | да | Пауза в учёбе: идущая, последняя, счёт и остаток за поток |
| `ends` | object (поля — в Def) | нет | Последние дни готовых сроков паузы; неделя и две — если помещаются в остаток |
