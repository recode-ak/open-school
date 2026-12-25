<!-- dmg-core docs gen — не править -->

# Модули

Вид: UC (`useCase`) · id: `open-school/course/listModules` · открыт человеку

Список модулей с фильтрами по статусу, автору, названию и тегам — карточками без проектов.

Код: `platform/domain/src/course/module/uc/list-modules.uc.ts`, `backend/course/src/module/uc/list-modules.uc.ts`

## Связи

- → Работает с агрегатом: [Модуль](module.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [📦 Модуль потока](../../openSchoolUi/streams/streamModulePick.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "draft" \| "published" \| "archived" | нет | Только модули в этом статусе |  |
| `authorId` | string (uuid) | нет | Только модули этого автора |  |
| `title` | string | нет | Подстрока заголовка модуля без учёта регистра | чувствительное |
| `tags` | string[] | нет | Только модули хотя бы с одним из тегов | чувствительное |
| `sort` | string | нет | Порядок: `createdAt\|title:asc\|desc` | чувствительное |
| `limit` | integer | нет | Сколько модулей вернуть |  |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `title` | string | да | Заголовок модуля |
| `description` | string | да | Описание модуля |
| `status` | "draft" \| "published" \| "archived" | да | Статус модуля: черновик, опубликован, в архиве |
| `tags` | string[] | нет | Теги: Веб, js, JavaScript |
