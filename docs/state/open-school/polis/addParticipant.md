<!-- dmg-core docs gen — не править -->

# Добавить участника

Вид: UC (`useCase`) · id: `open-school/polis/addParticipant` · открыт человеку · внешний модуль

Делает человека участником полиса: без голоса и прав организатора. Набор может быть и закрыт. Вернувшийся начинает новый период. Причина — по желанию. Человека за вызовом нет — это может приложение, которое ведёт полис, и только с причиной; автор записи — оно. Случилось раньше — happened; перенесённому, happened.imported, причина не нужна. Имя, день, автор и причина видны всем и остаются в истории. Сервис людей не ответил, а раньше polis этого человека не видел, — отказ SERVICE_UNAVAILABLE, где `service` — «user»: ничего не записано, повторить можно.

## Связи

- → Проверяет правило: [День события называет хозяин](polis.md#ownerNamed) (внешний модуль), [Человека знает сервис людей](polis.md#personKnown) (внешний модуль), [Меняет приложение-хозяин](polis.md#sentByOwner) (внешний модуль)
- → Публикует: [Добавлен в участники](events.md#polis/participantAdded) (внешний модуль)
- → Отказывает ошибкой: [Уже член полиса](errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Нужна причина](errors.md#polis/POLIS_BASIS_REQUIRED) (внешний модуль), [Полис закрыт](errors.md#polis/POLIS_CLOSED) (внешний модуль), [Полиса нет](errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Хозяин полиса не назван](errors.md#polis/POLIS_OWNER_APP_ABSENT) (внешний модуль), [Полис ведёт другое приложение](errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль), [День раньше, чем можно](errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Id периода занят](errors.md#polis/POLIS_PERIOD_ID_TAKEN) (внешний модуль), [Человек не найден](errors.md#polis/POLIS_PERSON_UNKNOWN) (внешний модуль)
- → Работает с агрегатом: [Полис](polis.md) (внешний модуль)
- ← Вызывает UC: [Принять заявку в поток](../stream/approveEnrollmentRequest.md), [Указать исход студента](../stream/completeStudent.md), [Выйти из потока](../stream/dropStudent.md), [Записаться на поток](../stream/enrollStudent.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps), [Мониторинг бездействующих студентов](../stream/index.md#inactivitySweep), [Вернуть студента в поток](../stream/reinstateStudent.md), [Сверить потоки с polis](../stream/index.md#syncStreamPolises)

## Свойства

- `type`: command
- `callers`: user, system
- `policy`: `canOrganize` — Организатор полиса; отказ: «Это может только организатор этого полиса.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `polisId` | string (uuid) | да | Идентификатор сущности |
| `personId` | string (uuid) | да | Идентификатор человека, о котором запись |
| `periodId` | string (uuid) | нет | Id нового периода от приложения: повтор с ним второй записи не сделает; нет — даст polis |
| `basis` | string | нет | Основание |
| `happened` | object (поля — в Def, отпечаток 1912) | нет | Когда это случилось, если отправлено позже или перенесено; называет только приложение-хозяин |

Незнакомые поля — отказ.

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `periodId` | string (uuid) | да | Идентификатор периода участника |
