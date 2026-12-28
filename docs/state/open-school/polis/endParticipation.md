<!-- dmg-core docs gen — не править -->

# Прекратить участие

Вид: UC (`useCase`) · id: `open-school/polis/endParticipation` · открыт человеку · внешний модуль

Заканчивает период участника с причиной; итог остаётся. Добавить снова можно, это новый период. Причина, день и автор видны всем и остаются в истории. Человека за вызовом нет — это может приложение, которое ведёт полис; автор записи — оно. Случилось раньше — happened; перенесённому, happened.imported, причина не нужна.

## Связи

- → Проверяет правило: [День события называет хозяин](polis.md#ownerNamed) (внешний модуль), [Меняет приложение-хозяин](polis.md#sentByOwner) (внешний модуль)
- → Публикует: [Участие прекращено](events.md#polis/participationEnded) (внешний модуль)
- → Отказывает ошибкой: [Полис закрыт](errors.md#polis/POLIS_CLOSED) (внешний модуль), [Полиса нет](errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Не участник](errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [Хозяин полиса не назван](errors.md#polis/POLIS_OWNER_APP_ABSENT) (внешний модуль), [Полис ведёт другое приложение](errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль), [День раньше, чем можно](errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Этот период уже закончен](errors.md#polis/POLIS_PERIOD_ENDED) (внешний модуль), [Периода нет](errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль)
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
| `periodId` | string (uuid) | нет | Какой период закончить: запоздавший повтор не тронет новый; нет — тот, что идёт |
| `basis` | string | нет | Причина; не назвать её можно только у перенесённого |
| `happened` | object (поля — в Def, отпечаток 1912) | нет | Когда это случилось, если отправлено позже или перенесено; называет только приложение-хозяин |

Незнакомые поля — отказ.

### `output`

_Полей нет._
