<!-- dmg-core docs gen — не править -->

# Карточка этапа

Вид: Экран (`screen`) · id: `openSchoolUi/courses/stageCard`

Этап курса: модули этапа, позиция этапа в программе и листание этапов.

Код: `platform/ui/src/courses/browse-courses/stage-card.screen.ts`, `frontend/courses/logic/src/browse-courses/stage-card.scode.ts`, `frontend/courses/chat/src/browse-courses/stage-card.view.ts`

## Связи

- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Модуль](../../open-school/course/getModule.md)
- ← Включает: [Каталог курсов](browseCourses.md)
- ← Ведёт на экран: [Открыть этап](courseCard.md#openStage), [След. этап ▶️](stageCard.md#next), [◀️ Пред. этап](stageCard.md#prev)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. этап ▶️ `openSchoolUi/courses/stageCard/next` | Следующий этап программы курса. | hint: Соседний этап курса — экран остаётся тем же | → Ведёт на экран: [Карточка этапа](stageCard.md) |
| <a id="openModule"></a>Открыть модуль `openSchoolUi/courses/stageCard/openModule` | Открывает модуль этапа — карточку с проектами. | hint: Выбери модуль — внутри проекты и уроки; input: { moduleId: string (uuid) } | → Ведёт на экран: [Карточка модуля](moduleCard.md) |
| <a id="prev"></a>◀️ Пред. этап `openSchoolUi/courses/stageCard/prev` | Предыдущий этап программы курса. | hint: Соседний этап курса — экран остаётся тем же | → Ведёт на экран: [Карточка этапа](stageCard.md) |

## Свойства

- `hint`: Этап курса: его модули по порядку
- `examples`: stage, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Курс |
| `stage` | integer | да | Номер этапа в программе курса, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `stage` | object (поля — в Def, отпечаток f713) | нет | Этап курса; нет — этап не найден в программе или недоступен |
