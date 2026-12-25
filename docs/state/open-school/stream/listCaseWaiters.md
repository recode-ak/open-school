<!-- dmg-core docs gen — не править -->

# Кто ждёт по задаче

Вид: UC (`useCase`) · id: `open-school/stream/listCaseWaiters`

Человек записи, которая всё ещё ждёт решения по задаче ментора — заявке в поток, просьбе вернуться или итогу; задача другого вида или уже решено — пусто.

Код: `platform/domain/src/stream/student/uc/list-case-waiters.uc.ts`, `backend/stream/src/student/uc/list-case-waiters.uc.ts`

## Связи

- → Работает с агрегатом: [Студент](student.md)
- ← Получатели из UC: [Ментору напомнили о твоей задаче](../../openSchoolUi/learning/waitNoticed.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `refs` | object | да | Ссылки задачи: у задач записи — studentId |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Человек записи, которая ждёт |
