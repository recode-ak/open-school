<!-- dmg-core docs gen — не править -->

# Карточка модуля

Вид: Экран (`screen`) · id: `openSchoolUi/courses/moduleCard`

Модуль курса: проекты модуля, позиция модуля в области и листание модулей.

Код: `platform/ui/src/courses/browse-courses/module-card.screen.ts`, `frontend/courses/logic/src/browse-courses/module-card.scode.ts`, `frontend/courses/chat/src/browse-courses/module-card.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Модуль](../../open-school/course/getModule.md), [Снимок контента модуля](../../open-school/course/getModuleSnapshot.md)
- ← Включает: [Каталог курсов](browseCourses.md)
- ← Ведёт на экран: [Открыть модуль](courseCard.md#openModule), [След. модуль ▶️](moduleCard.md#next), [◀️ Пред. модуль](moduleCard.md#prev), [Открыть модуль](stageCard.md#openModule)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. модуль ▶️ `openSchoolUi/courses/moduleCard/next` | Следующий модуль области. | hint: Соседний модуль той же области — экран остаётся тем же | → Ведёт на экран: [Карточка модуля](moduleCard.md) |
| <a id="openProject"></a>Открыть проект `openSchoolUi/courses/moduleCard/openProject` | Открывает проект модуля — карточку с уроками. | hint: Выбери проект — внутри уроки; input: { projectId: string (uuid) } | → Ведёт на экран: [Карточка проекта](projectCard.md) |
| <a id="prev"></a>◀️ Пред. модуль `openSchoolUi/courses/moduleCard/prev` | Предыдущий модуль области. | hint: Соседний модуль той же области — экран остаётся тем же | → Ведёт на экран: [Карточка модуля](moduleCard.md) |

## Свойства

- `hint`: Модуль курса: проекты модуля по порядку
- `examples`: inStage, noStages, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Курс |
| `moduleId` | string (uuid) | да | Модуль |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `module` | object (поля — в Def, отпечаток 9c8e) | нет | Модуль курса; нет — модуль не найден в программе или недоступен |
