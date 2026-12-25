<!-- dmg-core docs gen — не править -->

# Шаг

Вид: Агрегат (`aggregate`) · id: `open-school/course/step`

Шаг урока: текст, код или файл; публикуется вместе с уроком, архив — для снятых с обучения.

Код: `platform/domain/src/course/step/step.ar.ts`

## Связи

- ← Работает с агрегатом: [Шаги снимка потока](getSnapshotSteps.md), [Шаг](getStep.md), [Шаги уроков](getStepsByLessons.md)

## Состав

| Вид | Узлов |
|---|---|
| [Ошибка](errors.md) | 1 |

## Свойства

### `state`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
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
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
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
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `moduleId` | string (uuid) | да | Идентификатор модуля |
| `description` | string | да | Описание шага |
| `content` | string | нет | Содержимое шага |
| `status` | "draft" \| "published" \| "archived" | да | Статус шага: черновик, опубликован, в архиве |
| `kind` | "file" | да | Вид шага: с файлом |
| `file` | object (поля — в Def, отпечаток f53d) | да | Файл шага |

### `statuses`

```json
{"draft":{"label":"Черновик"},"published":{"label":"Опубликован"},"archived":{"label":"В архиве"}}
```
