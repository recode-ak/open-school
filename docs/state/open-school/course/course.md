<!-- dmg-core docs gen — не править -->

# Курс

Вид: Агрегат (`aggregate`) · id: `open-school/course/course`

Курс: программа из модулей, разбитая на этапы; публикуется для записи.

Код: `platform/domain/src/course/course/course.ar.ts`

## Связи

- ← Работает с агрегатом: [Курс](getCourse.md), [Курс модуля](getCourseByModule.md), [Запись на курс](getCourseEnrollment.md), [Курсы, включающие модуль](getCoursesIncludingModule.md), [Курсы, начинающиеся с модуля](getCoursesStartingWithModule.md), [Запись на модуль](getModuleEnrollment.md), [Место модуля в курсе](getModulePlace.md), [Условие допуска к модулю](getModulePrerequisite.md), [Тот же модуль](getSameModules.md), [Курсы](listCourses.md)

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
| `title` | string | да | Заголовок курса |
| `description` | string | да | Описание курса |
| `authorId` | string (uuid) | да | Идентификатор автора |
| `moduleIds` | string (uuid)[] | да | Программа: модули по порядку прохождения |
| `phases` | object[] (поля — в Def, отпечаток 6222) | да | Этапы программы: метки, с которых начинается этап |
| `status` | "draft" \| "published" \| "archived" | да | Статус курса: черновик, опубликован, в архиве |

### `statuses`

```json
{"draft":{"label":"Черновик"},"published":{"label":"Опубликован"},"archived":{"label":"В архиве"}}
```
