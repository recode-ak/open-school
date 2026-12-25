<!-- dmg-core docs gen — не править -->

# Урок программы

Вид: Экран (`screen`) · id: `openSchoolUi/learning/programLesson`

Урок программы: шаги урока со статусами и кнопками доступных шагов, место урока в проекте и листание уроков. Данные — `contentSnapshot` из `GetStreamUcDef`, заголовки шагов — `GetStreamLessonStepsUcDef`, прогресс — `GetStudentProgressUcDef`; аудитория — `canManage` и запись `GetStudentInStreamUcDef`. Видимость: ментор потока видит все тела шагов; студент с записью — статусы и доступные тела; остальные — только заголовки. Живому студенту — ещё «К текущему шагу», если текущий шаг дерева есть.

Код: `platform/ui/src/learning/shared/program-lesson.screen.ts`, `frontend/learning/logic/src/shared/program-lesson.scode.ts`, `frontend/learning/chat/src/shared/program-lesson.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Шаги уроков потока](../../open-school/stream/getStreamLessonSteps.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- ← Включает: [Моя учёба](myStudy.md), [Программа модуля](viewProgram.md)
- ← Ведёт на экран: [След. урок ▶️](programLesson.md#next), [◀️ Пред. урок](programLesson.md#prev), [Открыть урок](programProject.md#openLesson), [📖 К уроку](programStep.md#toLesson)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 5 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. урок ▶️ `openSchoolUi/learning/programLesson/next` | Следующий урок проекта. | hint: Соседний урок проекта — экран остаётся тем же | → Ведёт на экран: [Урок программы](programLesson.md) |
| <a id="openStep"></a>Открыть шаг `openSchoolUi/learning/programLesson/openStep` | Открывает шаг урока — карточку с телом шага. | hint: Выбери шаг — внутри его тело; input: { stepId: string (uuid) } | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="prev"></a>◀️ Пред. урок `openSchoolUi/learning/programLesson/prev` | Предыдущий урок проекта. | hint: Соседний урок проекта — экран остаётся тем же | → Ведёт на экран: [Урок программы](programLesson.md) |
| <a id="toCurrent"></a>▶️ К текущему шагу `openSchoolUi/learning/programLesson/toCurrent` | Текущий шаг студента по дереву прогресса — карточка шага, с которого он продолжит. | hint: Продолжить с шага, на котором остановился | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="toProgram"></a>📖 К программе `openSchoolUi/learning/programLesson/toProgram` | Программа модуля — проекты потока списком. | hint: К списку проектов модуля | → Ведёт на экран: [📖 Программа модуля](streamProgram.md) |

## Свойства

- `hint`: Урок модуля: его шаги по порядку и соседние уроки
- `examples`: mentor, student, guest

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `projectId` | string (uuid) | да | Идентификатор проекта |
| `lessonId` | string (uuid) | да | Идентификатор урока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `lesson` | object (поля — в Def, отпечаток 0ae3) | нет | Урок программы; нет — урока нет в снимке потока или он недоступен |
| `currentStep` | object (поля — в Def, отпечаток ad33) | нет | Текущий шаг живой записи; нет — программа пройдена или аудитория не студент |
