<!-- dmg-core docs gen — не править -->

# Учёба человека

Вид: UC (`useCase`) · id: `open-school/stream/getUserStudy` · открыт человеку

Участия человека в потоках — запись студента и поток; подробности читают getStudentProgress и getStream — и итоги: с какого времени учится, последнее занятие, дни занятий, ритм по неделям. Заявки и отклонённые не входят.

Код: `platform/domain/src/stream/student/uc/get-user-study.uc.ts`, `backend/stream/src/student/uc/get-user-study.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [👤 Профиль](../../openSchoolUi/profile/profile.md), [✍️ Авторство](../../openSchoolUi/profile/profileAuthoring.md), [🧭 Менторство](../../openSchoolUi/profile/profileMentoring.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор человека, чья учёба нужна |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streams` | object[] (поля — в Def, отпечаток 608d) | да | Участия человека: живые первыми, затем свежие сверху; заявки и отклонённые не входят |
| `summary` | object (поля — в Def, отпечаток 387f) | нет | Итоги; участий нет — нет |
