<!-- dmg-core docs gen — не править -->

# Шаг

Вид: UC (`useCase`) · id: `open-school/course/getStep`

Шаг по идентификатору: опубликованный — модератору, автору модуля, ментору и автору (роль); неопубликованный — модератору и автору модуля, остальным — отказ.

Код: `platform/domain/src/course/step/uc/get-step.uc.ts`, `backend/course/src/step/uc/get-step.uc.ts`

## Связи

- → Отказывает ошибкой: [Модуль не найден](errors.md#module/MODULE_NOT_FOUND), [Шаг не найден](errors.md#step/STEP_NOT_FOUND)
- → Работает с агрегатом: [Шаг](step.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `stepId` | string (uuid) | да | Идентификатор шага |

### `output`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `description` | string | да | Описание шага |
| `content` | string | нет | Содержимое шага |
| `status` | "draft" \| "published" \| "archived" | да | Статус шага: черновик, опубликован, в архиве |
| `kind` | "text" | да | Вид шага: текстовый |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `description` | string | да | Описание шага |
| `content` | string | нет | Содержимое шага |
| `status` | "draft" \| "published" \| "archived" | да | Статус шага: черновик, опубликован, в архиве |
| `kind` | "code" | да | Вид шага: с кодом |
| `code` | string | да | Код шага |
| `language` | string | нет | Язык кода |

Вариант 3:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `description` | string | да | Описание шага |
| `content` | string | нет | Содержимое шага |
| `status` | "draft" \| "published" \| "archived" | да | Статус шага: черновик, опубликован, в архиве |
| `kind` | "file" | да | Вид шага: с файлом |
| `file` | object (поля — в Def, отпечаток f53d) | да | Файл шага |
