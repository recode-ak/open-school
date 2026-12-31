<!-- dmg-core docs gen — не править -->

# У кого кончилась учёба

Вид: UC (`useCase`) · id: `open-school/stream/listStudyEndings`

Кому поставили исход или кто ушёл позже названного момента — для соседних модулей; вернувшихся и записавшихся снова здесь нет. Случившееся раньше, но записанное позже, не отдаётся.

Код: `platform/domain/src/stream/student/uc/list-study-endings.uc.ts`, `backend/stream/src/student/uc/list-study-endings.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [Открыть пропущенные круги отзывов](../peer-review/index.md#openMissedRounds)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `since` | integer | да | Время после которого кончилась учёба |

### `output`

Массив:

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | "completed" | да | Поставлен исход |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `streamId` | string (uuid) | да | Идентификатор потока |
| `outcome` | "advanced" \| "not_advanced" \| "unfinished" | да | исхода модуля |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | "abandoned" | да | Ушёл с учёбы |
| `studentId` | string (uuid) | да | Идентификатор записи студента |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `streamId` | string (uuid) | да | Идентификатор потока |
| `who` | "self" \| "mentor" \| "platform" | да | инициатора ухода: сам, платформа по сроку без занятий; mentor — только в прежних записях |
