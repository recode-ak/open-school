<!-- dmg-core docs gen — не править -->

# Шаг потока

Вид: UC (`useCase`) · id: `open-school/stream/getStreamStep` · открыт человеку

Шаг из программы потока для его студента, ментора или модератора — независимо от статуса шага в курсе.

Код: `platform/domain/src/stream/stream/uc/get-stream-step.uc.ts`, `backend/stream/src/stream/uc/get-stream-step.uc.ts`

## Связи

- → Вызывает UC: [Шаги снимка потока](../course/getSnapshotSteps.md)
- → Отказывает ошибкой: [Шаг не найден](../course/errors.md#step/STEP_NOT_FOUND), [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Шаг программы](../../openSchoolUi/learning/programStep.md), [Шаг занятия](../../openSchoolUi/learning/studyStep.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: `canReadStep` — Студент потока с выданным шагом, ментор потока или модератор: `hasIssuedStep` — Студент потока, шаг в его прогрессе или `isStreamMentor` — Ментор потока или `isModerator` — Модератор; отказ: «Нет доступа к материалам потока»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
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
