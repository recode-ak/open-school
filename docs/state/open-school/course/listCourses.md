<!-- dmg-core docs gen — не править -->

# Курсы

Вид: UC (`useCase`) · id: `open-school/course/listCourses` · открыт человеку

Список курсов с фильтрами по статусу, автору и названию — с программой и этапами.

Код: `platform/domain/src/course/course/uc/list-courses.uc.ts`, `backend/course/src/course/uc/list-courses.uc.ts`

## Связи

- → Работает с агрегатом: [Курс](course.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [Карточка курса](../../openSchoolUi/courses/courseCard.md), [👤 Профиль](../../openSchoolUi/profile/profile.md), [✍️ Авторство](../../openSchoolUi/profile/profileAuthoring.md), [🧭 Менторство](../../openSchoolUi/profile/profileMentoring.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `status` | "draft" \| "published" \| "archived" | нет | Только курсы в этом статусе; без него — опубликованные |  |
| `authorId` | string (uuid) | нет | Только курсы этого автора |  |
| `title` | string | нет | Подстрока заголовка курса без учёта регистра | чувствительное |
| `sort` | string | нет | Порядок: `createdAt\|title:asc\|desc` | чувствительное |
| `limit` | integer | нет | Сколько курсов вернуть |  |

### `output`

Массив:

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
