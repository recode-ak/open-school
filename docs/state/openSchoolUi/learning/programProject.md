<!-- dmg-core docs gen — не править -->

# Проект программы

Вид: Экран (`screen`) · id: `openSchoolUi/learning/programProject`

Проект программы: уроки проекта со статусами или числом шагов, место проекта в модуле и листание проектов. Данные — `contentSnapshot` из `GetStreamUcDef`, дерево `GetStudentProgressUcDef`; аудитория — `canManage` и запись `GetStudentInStreamUcDef`. Видимость: ментор потока видит все тела шагов; студент с записью — статусы и доступные тела; остальные — только заголовки. Живому студенту — ещё «К текущему шагу», если текущий шаг дерева есть.

Код: `platform/ui/src/learning/shared/program-project.screen.ts`, `frontend/learning/logic/src/shared/program-project.scode.ts`, `frontend/learning/chat/src/shared/program-project.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- ← Включает: [Моя учёба](myStudy.md), [Программа модуля](viewProgram.md)
- ← Ведёт на экран: [След. проект ▶️](programProject.md#next), [◀️ Пред. проект](programProject.md#prev), [Открыть проект](streamProgram.md#openProject)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. проект ▶️ `openSchoolUi/learning/programProject/next` | Следующий проект модуля. | hint: Соседний проект модуля — экран остаётся тем же | → Ведёт на экран: [Проект программы](programProject.md) |
| <a id="openLesson"></a>Открыть урок `openSchoolUi/learning/programProject/openLesson` | Открывает урок проекта — шаги урока. | hint: Выбери урок — внутри шаги; input: { lessonId: string (uuid) } | → Ведёт на экран: [Урок программы](programLesson.md) |
| <a id="prev"></a>◀️ Пред. проект `openSchoolUi/learning/programProject/prev` | Предыдущий проект модуля. | hint: Соседний проект модуля — экран остаётся тем же | → Ведёт на экран: [Проект программы](programProject.md) |
| <a id="toCurrent"></a>▶️ К текущему шагу `openSchoolUi/learning/programProject/toCurrent` | Текущий шаг студента по дереву прогресса — карточка шага, с которого он продолжит. | hint: Продолжить с шага, на котором остановился | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="toProgram"></a>📖 К программе `openSchoolUi/learning/programProject/toProgram` | Программа модуля — проекты потока списком. | hint: К списку проектов модуля | → Ведёт на экран: [📖 Программа модуля](streamProgram.md) |

## Свойства

- `hint`: Проект модуля: уроки по порядку и соседние проекты
- `examples`: mentor, student, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `projectId` | string (uuid) | да | Идентификатор проекта |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `project` | object (поля — в Def, отпечаток 85fa) | нет | Проект программы; нет — проекта нет в снимке потока или он недоступен |
| `currentStep` | object (поля — в Def, отпечаток ad33) | нет | Текущий шаг живой записи; нет — программа пройдена или аудитория не студент |
