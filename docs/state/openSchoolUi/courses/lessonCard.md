<!-- dmg-core docs gen — не править -->

# Карточка урока

Вид: Экран (`screen`) · id: `openSchoolUi/courses/lessonCard`

Урок проекта: шаги урока со статусом, позиция урока в проекте и листание уроков.

Код: `platform/ui/src/courses/browse-courses/lesson-card.screen.ts`, `frontend/courses/logic/src/browse-courses/lesson-card.scode.ts`, `frontend/courses/chat/src/browse-courses/lesson-card.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Модуль](../../open-school/course/getModule.md), [Снимок контента модуля](../../open-school/course/getModuleSnapshot.md), [Шаги уроков](../../open-school/course/getStepsByLessons.md)
- ← Включает: [Каталог курсов](browseCourses.md)
- ← Ведёт на экран: [След. урок ▶️](lessonCard.md#next), [◀️ Пред. урок](lessonCard.md#prev), [Открыть урок](projectCard.md#openLesson)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. урок ▶️ `openSchoolUi/courses/lessonCard/next` | Следующий урок проекта. | hint: Соседний урок проекта — экран остаётся тем же | → Ведёт на экран: [Карточка урока](lessonCard.md) |
| <a id="prev"></a>◀️ Пред. урок `openSchoolUi/courses/lessonCard/prev` | Предыдущий урок проекта. | hint: Соседний урок проекта — экран остаётся тем же | → Ведёт на экран: [Карточка урока](lessonCard.md) |

## Свойства

- `hint`: Урок проекта: его шаги по порядку, внутрь шага не заходим
- `examples`: lesson, withDraftStep, decorated, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Курс |
| `moduleId` | string (uuid) | да | Модуль |
| `projectId` | string (uuid) | да | Проект |
| `lessonId` | string (uuid) | да | Урок |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `lesson` | object (поля — в Def, отпечаток 3c19) | нет | Урок проекта; нет — урок не найден в проекте или недоступен |
