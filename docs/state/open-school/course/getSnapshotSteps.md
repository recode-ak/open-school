<!-- dmg-core docs gen — не править -->

# Шаги снимка потока

Вид: UC (`useCase`) · id: `open-school/course/getSnapshotSteps`

Шаги по списку идентификаторов в порядке списка, любого статуса — для чтения материалов потока по снимку; отсутствующие пропускаются.

Код: `platform/domain/src/course/step/uc/get-snapshot-steps.uc.ts`, `backend/course/src/step/uc/get-snapshot-steps.uc.ts`

## Связи

- → Работает с агрегатом: [Шаг](step.md)
- ← Вызывает UC: [Шаги уроков потока](../stream/getStreamLessonSteps.md), [Шаг потока](../stream/getStreamStep.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `stepIds` | string (uuid)[] | да | Шаги снимка |

### `output`

Массив:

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
