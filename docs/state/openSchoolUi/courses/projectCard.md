<!-- dmg-core docs gen — не править -->

# Карточка проекта

Вид: Экран (`screen`) · id: `openSchoolUi/courses/projectCard`

Проект модуля: уроки проекта, позиция проекта в модуле и листание проектов.

Код: `platform/ui/src/courses/browse-courses/project-card.screen.ts`, `frontend/courses/logic/src/browse-courses/project-card.scode.ts`, `frontend/courses/chat/src/browse-courses/project-card.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Модуль](../../open-school/course/getModule.md), [Снимок контента модуля](../../open-school/course/getModuleSnapshot.md), [Шаги уроков](../../open-school/course/getStepsByLessons.md)
- ← Включает: [Каталог курсов](browseCourses.md)
- ← Ведёт на экран: [Открыть проект](moduleCard.md#openProject), [След. проект ▶️](projectCard.md#next), [◀️ Пред. проект](projectCard.md#prev)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. проект ▶️ `openSchoolUi/courses/projectCard/next` | Следующий проект модуля. | hint: Соседний проект модуля — экран остаётся тем же | → Ведёт на экран: [Карточка проекта](projectCard.md) |
| <a id="openLesson"></a>Открыть урок `openSchoolUi/courses/projectCard/openLesson` | Открывает урок проекта — карточку с шагами. | hint: Выбери урок — внутри шаги урока; input: { lessonId: string (uuid) } | → Ведёт на экран: [Карточка урока](lessonCard.md) |
| <a id="prev"></a>◀️ Пред. проект `openSchoolUi/courses/projectCard/prev` | Предыдущий проект модуля. | hint: Соседний проект модуля — экран остаётся тем же | → Ведёт на экран: [Карточка проекта](projectCard.md) |

## Свойства

- `hint`: Проект модуля: уроки проекта по порядку
- `examples`: project, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Курс |
| `moduleId` | string (uuid) | да | Модуль |
| `projectId` | string (uuid) | да | Проект |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `project` | object (поля — в Def, отпечаток c32f) | нет | Проект модуля; нет — проект не найден в снимке или недоступен |
