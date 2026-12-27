<!-- dmg-core docs gen — не править -->

# Модуль

Вид: Агрегат (`aggregate`) · id: `open-school/course/module`

Модуль курса: проекты из уроков; публикуется для обучения, архив — для снятых с обучения.

Код: `platform/domain/src/course/module/module.ar.ts`

## Связи

- ← Работает с агрегатом: [Модуль](getModule.md), [Снимок контента модуля](getModuleSnapshot.md), [Название модуля](getModuleTitle.md), [Модули](listModules.md)

## Состав

| Вид | Узлов |
|---|---|
| [Ошибка](errors.md) | 1 |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `title` | string | да | Заголовок модуля |
| `description` | string | да | Описание модуля |
| `authorId` | string (uuid) | да | Идентификатор автора |
| `targetAudience` | string | нет | Целевая аудитория |
| `goal` | string | нет | Цель обучения |
| `result` | string | нет | Результат обучения |
| `rules` | string | нет | Правила прохождения |
| `additional` | string | нет | Дополнительные материалы |
| `tags` | string[] | нет | Теги: Веб, js, JavaScript |
| `status` | "draft" \| "published" \| "archived" | да | Статус модуля: черновик, опубликован, в архиве |
| `projects` | object[] (поля — в Def, отпечаток 9363) | да | Проекты модуля по порядку прохождения |

### `statuses`

```json
{"draft":{"label":"Черновик"},"published":{"label":"Опубликован"},"archived":{"label":"В архиве"}}
```
