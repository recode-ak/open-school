<!-- dmg-core docs gen — не править -->

# Вступить в участники

Вид: UC (`useCase`) · id: `open-school/polis/joinPolis` · открыт человеку · внешний модуль

Вызывающий сам становится участником: без голоса и прав организатора, членом — нет. Набор должен быть открыт. Ушедший вступает снова, это новый период. Вступил раньше, а запись опоздала — happened. Имя и день видны всем и остаются в истории.

## Связи

- → Проверяет правило: [День события называет хозяин](polis.md#ownerNamed) (внешний модуль), [Меняет приложение-хозяин](polis.md#sentByOwner) (внешний модуль)
- → Публикует: [Вступил в участники](events.md#polis/participantJoined) (внешний модуль)
- → Отказывает ошибкой: [Уже член полиса](errors.md#polis/POLIS_ALREADY_MEMBER) (внешний модуль), [Уже участник](errors.md#polis/POLIS_ALREADY_PARTICIPANT) (внешний модуль), [Полис закрыт](errors.md#polis/POLIS_CLOSED) (внешний модуль), [Набор закрыт](errors.md#polis/POLIS_ENROLLMENT_CLOSED) (внешний модуль), [Полиса нет](errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Хозяин полиса не назван](errors.md#polis/POLIS_OWNER_APP_ABSENT) (внешний модуль), [Полис ведёт другое приложение](errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль), [День раньше, чем можно](errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Id периода занят](errors.md#polis/POLIS_PERIOD_ID_TAKEN) (внешний модуль)
- → Работает с агрегатом: [Полис](polis.md) (внешний модуль)
- ← Вызывает UC: [Принять заявку в поток](../stream/approveEnrollmentRequest.md), [Указать исход студента](../stream/completeStudent.md), [Выйти из потока](../stream/dropStudent.md), [Записаться на поток](../stream/enrollStudent.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps), [Мониторинг бездействующих студентов](../stream/index.md#inactivitySweep), [Вернуть студента в поток](../stream/reinstateStudent.md), [Сверить потоки с polis](../stream/index.md#syncStreamPolises)

## Свойства

- `type`: command
- `callers`: user, system
- `policy`: `isPerson` — Любой человек, за себя; отказ: «Это человек делает сам за себя.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `polisId` | string (uuid) | да | Идентификатор сущности |
| `periodId` | string (uuid) | нет | Id нового периода от приложения: повтор с ним второй записи не сделает; нет — даст polis |
| `happened` | object (поля — в Def, отпечаток 792c) | нет | Когда это случилось, если отправлено позже; называет только приложение-хозяин |

Незнакомые поля — отказ.

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `periodId` | string (uuid) | да | Идентификатор периода участника |
