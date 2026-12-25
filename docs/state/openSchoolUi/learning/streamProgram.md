<!-- dmg-core docs gen — не править -->

# 📖 Программа модуля

Вид: Экран (`screen`) · id: `openSchoolUi/learning/streamProgram`

Проекты модуля потока списком: ментору и гостю — число уроков, студенту — статусы и прогресс. Данные — `contentSnapshot` из `GetStreamUcDef` и дерево `GetStudentProgressUcDef`; аудитория — `canManage` из `GetStreamUcDef` и запись `GetStudentInStreamUcDef`. Живому студенту — ещё «К текущему шагу», если текущий шаг дерева есть.

Код: `platform/ui/src/learning/shared/stream-program.screen.ts`, `frontend/learning/logic/src/shared/stream-program.scode.ts`, `frontend/learning/chat/src/shared/stream-program.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- ← Включает: [Моя учёба](myStudy.md), [Программа модуля](viewProgram.md)
- ← Ведёт на экран: [📖 К программе](programLesson.md#toProgram), [📖 К программе](programProject.md#toProgram), [📖 К программе](programStep.md#toProgram), [📖 Программа модуля](studyHub.md#toProgram), [📖 Программа модуля](../streams/streamCard.md#program)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="openProject"></a>Открыть проект `openSchoolUi/learning/streamProgram/openProject` | Открывает проект программы — уроки проекта. | hint: Выбери проект — внутри уроки; input: { projectId: string (uuid) } | → Ведёт на экран: [Проект программы](programProject.md) |
| <a id="toCurrent"></a>▶️ К текущему шагу `openSchoolUi/learning/streamProgram/toCurrent` | Текущий шаг студента по дереву прогресса — карточка шага, с которого он продолжит. | hint: Продолжить с шага, на котором остановился | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/learning/streamProgram/toStream` | Возврат в карточку потока — для входа по ссылке, когда пути назад нет. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |

## Свойства

- `hint`: Что учат в этом потоке: проекты и уроки модуля
- `examples`: mentor, student, guest, empty, longTitles

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `projects` | object[] (поля — в Def, отпечаток 8c69) | да | Проекты модуля — строки списка и кнопки перехода |
| `currentStep` | object (поля — в Def, отпечаток ad33) | нет | Текущий шаг живой записи; нет — программа пройдена или аудитория не студент |
