<!-- dmg-core docs gen — не править -->

# Модуль

Вид: UC (`useCase`) · id: `open-school/course/getModule` · открыт человеку

Модуль по идентификатору: неопубликованный виден автору и модератору, остальным — отказ.

Код: `platform/domain/src/course/module/uc/get-module.uc.ts`, `backend/course/src/module/uc/get-module.uc.ts`

## Связи

- → Отказывает ошибкой: [Модуль не найден](errors.md#module/MODULE_NOT_FOUND)
- → Работает с агрегатом: [Модуль](module.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Карточка курса](../../openSchoolUi/courses/courseCard.md), [Карточка урока](../../openSchoolUi/courses/lessonCard.md), [Карточка модуля](../../openSchoolUi/courses/moduleCard.md), [Желание пройти модуль](../../openSchoolUi/courses/moduleWish.md), [Карточка проекта](../../openSchoolUi/courses/projectCard.md), [Карточка этапа](../../openSchoolUi/courses/stageCard.md), [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md), [Открылся набор](../../openSchoolUi/courses/wishInvited.md), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [📝 Новый поток](../../openSchoolUi/streams/streamCreate.md), [🤔 Что дальше?](../../openSchoolUi/streams/streamNext.md), [✅ Выбор записан](../../openSchoolUi/streams/streamNextChosen.md)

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
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | да | Версия сущности (оптимистичная блокировка) |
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
