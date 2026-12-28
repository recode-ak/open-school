<!-- dmg-core docs gen — не править -->

# Принять уход из группы студентов

Вид: UC (`useCase`) · id: `open-school/stream/acceptGroupLeave`

Принимает уход из группы студентов школы: у каждой живой записи в потоках школы публикует событие leftGroup, выбывшему и не студенту — ничего.

Код: `platform/domain/src/stream/student/uc/accept-group-leave.uc.ts`, `backend/stream/src/student/uc/accept-group-leave.uc.ts`

## Связи

- → Проверяет правило: [Прежнее действие доведено](student.md#noBegun)
- → Публикует: [Студент ушёл из группы студентов](events.md#student/leftGroup)
- → Отказывает ошибкой: [Прошлое действие ещё записывается — попробуй через минуту](errors.md#student/STUDENT_POLIS_PENDING)
- → Работает с агрегатом: [Студент](student.md)
- ← Вызывает UC: [Участник вышел из группы студентов](../../index.md#openSchoolBot/signal-studentLeft)

## Свойства

- `type`: command
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор пользователя |

### `output`

_Полей нет._
