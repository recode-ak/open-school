<!-- dmg-core docs gen — не править -->

# Название модуля

Вид: UC (`useCase`) · id: `open-school/course/getModuleTitle`

Название модуля в любом статусе — для других модулей.

Код: `platform/domain/src/course/module/uc/get-module-title.uc.ts`, `backend/course/src/module/uc/get-module-title.uc.ts`

## Связи

- → Отказывает ошибкой: [Модуль не найден](errors.md#module/MODULE_NOT_FOUND)
- → Работает с агрегатом: [Модуль](module.md)
- ← Вызывает UC: [Создать поток](../stream/createStream.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Идентификатор модуля |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Заголовок модуля |
