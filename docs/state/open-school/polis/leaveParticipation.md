<!-- dmg-core docs gen — не править -->

# Уйти из участников

Вид: UC (`useCase`) · id: `open-school/polis/leaveParticipation` · открыт человеку · внешний модуль

Вызывающий уходит сам, согласие не нужно; причина — по желанию. Уходят из любого приложения, но день, если запись опоздала, — happened — принимают только от хозяина. Имя, дни и причина остаются в истории и видны всем, итог — тоже.

## Связи

- → Проверяет правило: [Опоздавший уход шлёт хозяин](polis.md#datedByOwner) (внешний модуль), [День события называет хозяин](polis.md#ownerNamed) (внешний модуль)
- → Публикует: [Ушёл из участников](events.md#polis/participantLeft) (внешний модуль)
- → Отказывает ошибкой: [Полиса нет](errors.md#polis/POLIS_NOT_FOUND) (внешний модуль), [Не участник](errors.md#polis/POLIS_NOT_PARTICIPANT) (внешний модуль), [Хозяин полиса не назван](errors.md#polis/POLIS_OWNER_APP_ABSENT) (внешний модуль), [Полис ведёт другое приложение](errors.md#polis/POLIS_OWNER_APP_OTHER) (внешний модуль), [День раньше, чем можно](errors.md#polis/POLIS_PERIOD_DAY_EARLY) (внешний модуль), [Этот период уже закончен](errors.md#polis/POLIS_PERIOD_ENDED) (внешний модуль), [Периода нет](errors.md#polis/POLIS_PERIOD_NOT_FOUND) (внешний модуль)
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
| `periodId` | string (uuid) | нет | Какой период закончить: запоздавший повтор не тронет новый; нет — тот, что идёт |
| `basis` | string | нет | Основание |
| `happened` | object (поля — в Def, отпечаток 792c) | нет | Когда это случилось, если отправлено позже; называет только приложение-хозяин |

Незнакомые поля — отказ.

### `output`

_Полей нет._
