<!-- dmg-core docs gen — не править -->

# Курс модуля

Вид: UC (`useCase`) · id: `open-school/course/getCourseByModule`

Курс, в программу которого входит модуль, любого статуса; модуль вне курсов — пусто.

Код: `platform/domain/src/course/course/uc/get-course-by-module.uc.ts`, `backend/course/src/course/uc/get-course-by-module.uc.ts`

## Связи

- → Работает с агрегатом: [Курс](course.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Идентификатор модуля |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `title` | string | да | Заголовок курса |
| `description` | string | да | Описание курса |
| `authorId` | string (uuid) | да | Идентификатор автора |
| `status` | "draft" \| "published" \| "archived" | да | Статус курса: черновик, опубликован, в архиве |
| `moduleIds` | string (uuid)[] | да | Программа: модули по порядку прохождения |
| `stages` | object[] (поля — в Def, отпечаток cc36) | да | Этапы курса по порядку прохождения |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
