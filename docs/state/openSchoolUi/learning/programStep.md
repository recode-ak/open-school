<!-- dmg-core docs gen — не править -->

# Шаг программы

Вид: Экран (`screen`) · id: `openSchoolUi/learning/programStep`

Шаг программы для чтения: крошки до урока, место шага в уроке, листание шагов и тело — текст, код или файл, а студенту — статус и полоса урока. Данные — `contentSnapshot` из `GetStreamUcDef`, прогресс — `GetStudentProgressUcDef`, тело — `GetStreamStepUcDef` (только ментору и студенту на доступном шаге); аудитория — `canManage` и запись `GetStudentInStreamUcDef`. Состояние карточки выбирает аудитория и запись: ментор потока — тело без статуса; студент с записью в потоке — шаг закрыт деревом или не из снимка → данных нет; шаг пройден → статус «Пройден» и полоса урока; шаг текущий и запись жива → статус «В процессе» и полоса; текущий шаг другой и запись жива → «К текущему шагу»; запись закрыта → только чтение; гость и посторонний — данных нет. Кнопки: «Пред. шаг» и «След. шаг» по месту и «К уроку» — всем, у кого есть шаг, на текущем шаге так же; о занятии кнопок нет — его начинают и ведут в «Моей учёбе» (`studyHub`, `studyStep`); законченное («программа пройдена», «запись закрыта», «остановился») — ещё «Моя учёба»; «К программе» — только когда шага нет.

Код: `platform/ui/src/learning/shared/program-step.screen.ts`, `frontend/learning/logic/src/shared/program-step.scode.ts`, `frontend/learning/chat/src/shared/program-step.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Шаг потока](../../open-school/stream/getStreamStep.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Прогресс студента](../../open-school/stream/getStudentProgress.md)
- ← Включает: [Моя учёба](myStudy.md), [Программа модуля](viewProgram.md)
- ← Ведёт на экран: [Открыть шаг](programLesson.md#openStep), [▶️ К текущему шагу](programLesson.md#toCurrent), [▶️ К текущему шагу](programProject.md#toCurrent), [След. шаг ▶️](programStep.md#next), [◀️ Пред. шаг](programStep.md#prev), [▶️ К текущему шагу](programStep.md#toCurrent), [▶️ К текущему шагу](streamProgram.md#toCurrent)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. шаг ▶️ `openSchoolUi/learning/programStep/next` | Следующий открытый шаг урока. | hint: Соседний шаг урока — экран остаётся тем же | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="prev"></a>◀️ Пред. шаг `openSchoolUi/learning/programStep/prev` | Предыдущий шаг урока. | hint: Соседний шаг урока — экран остаётся тем же | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="toCurrent"></a>▶️ К текущему шагу `openSchoolUi/learning/programStep/toCurrent` | Текущий шаг студента по дереву прогресса — карточка шага программы, с которого он продолжит. | hint: Продолжить с шага, на котором остановился | → Ведёт на экран: [Шаг программы](programStep.md) |
| <a id="toLesson"></a>📖 К уроку `openSchoolUi/learning/programStep/toLesson` | Урок шага — шаги урока со статусами. | hint: К шагам этого урока | → Ведёт на экран: [Урок программы](programLesson.md) |
| <a id="toProgram"></a>📖 К программе `openSchoolUi/learning/programStep/toProgram` | Программа модуля — проекты потока списком. | hint: К списку проектов модуля | → Ведёт на экран: [📖 Программа модуля](streamProgram.md) |
| <a id="toStudy"></a>🎓 Моя учёба `openSchoolUi/learning/programStep/toStudy` | Хаб учёбы своей записи. | hint: К учёбе: занятие, программа и прогресс | → Ведёт на экран: [🎓 Моя учёба](studyHub.md) |

## Свойства

- `hint`: Шаг урока: его тело, место в уроке и соседние шаги
- `examples`: mentor, student, completed, finished, closed, stopped, code, file, emptyBody, longText, longCode, longLines, missing

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `projectId` | string (uuid) | да | Идентификатор проекта |
| `lessonId` | string (uuid) | да | Идентификатор урока |
| `stepId` | string (uuid) | да | Идентификатор шага |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `step` | object (поля — в Def, отпечаток adcd) | нет | Шаг программы; нет — шага нет в снимке потока или он недоступен |
| `currentStep` | object (поля — в Def, отпечаток ad33) | нет | Текущий шаг живой записи; нет — на карточке текущего шага, программа пройдена или аудитория не студент |
