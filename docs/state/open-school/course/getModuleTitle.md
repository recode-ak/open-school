<!-- dmg-core docs gen — не править -->

# Название модуля

Вид: UC (`useCase`) · id: `open-school/course/getModuleTitle`

Название модуля в любом статусе — для других модулей.

Код: `platform/domain/src/course/module/uc/get-module-title.uc.ts`, `backend/course/src/module/uc/get-module-title.uc.ts`

## Связи

- → Отказывает ошибкой: [Модуль не найден](errors.md#module/MODULE_NOT_FOUND)
- → Работает с агрегатом: [Модуль](module.md)
- ← Вызывает UC: [Сверить потоки с polis](../stream/index.md#syncStreamPolises)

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
